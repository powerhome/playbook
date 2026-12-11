import { defineConfig, esmExternalRequirePlugin } from 'vite'
import { resolve } from 'path';
import { readdir, readFile } from 'node:fs/promises'
import RubyPlugin from 'vite-plugin-ruby'
import react from '@vitejs/plugin-react'
import consolidate from './app/javascript/rollup/consolidate-plugin.js';
import cssUrl from './app/javascript/rollup/css-url-plugin.js';
import preloadHelper from './app/javascript/rollup/preload-helper-plugin.js';
import externalRuntimeGuard from './app/javascript/rollup/external-runtime-guard-plugin.js';
import { env } from 'process';

const isProduction = env.NODE_ENV === 'production'
const rootDir = import.meta.dirname

// Kept external so consuming apps supply one copy. esmExternalRequirePlugin turns
// require("react") inside bundled CommonJS into an import, which the browser can load.
const external = [
  'maplibre-gl',
  'react',
  'react/jsx-runtime',
  'react-dom',
  // So a future import uses the app's copy instead of bundling Playbook's own server renderer
  'react-dom/server',
  'react-is',
  'tiptap/react',
  'highcharts',
  'highcharts-react-official',
  'highcharts/highcharts-more',
  'highcharts/modules/solid-gauge',
]

// Webpack treats m["module.exports"] on a namespace import as a named export.
// Pulse UI then fails to compile because react-is has no such export.
// Splitting the string keeps the runtime check and stops that rewrite.
const webpackSafeExternalRequire = () => ({
  name: 'webpack-safe-external-require',
  // Rewrites the final chunk code: with minification off (NODE_ENV other than production), a
  // renderChunk rewrite is lost when the chunk is rendered again. Whitespace is optional so
  // minified and unminified output both match, and [\w$]+ matches a second shim in the same
  // chunk, which Rolldown names m$1.
  generateBundle(_options, bundle) {
    for (const chunk of Object.values(bundle)) {
      if (chunk.type !== 'chunk') continue
      chunk.code = chunk.code.replace(
        /Object\.prototype\.hasOwnProperty\.call\(([\w$]+),(\s*)"module\.exports"\)(\s*)\?(\s*)\1\["module\.exports"\]/g,
        'Object.prototype.hasOwnProperty.call($1,$2"module"+".exports")$3?$4$1["module"+".exports"]',
      )
      // Checks the result, so a Rolldown change to the shim's shape fails here instead of in Pulse UI.
      for (const [, name] of chunk.code.matchAll(/import\s*\*\s*as\s*([\w$]+)\s*from/g)) {
        if (chunk.code.includes(`${name}["module.exports"]`)) {
          this.error(`${chunk.fileName} reads ${name}["module.exports"] from a namespace import, which webpack rewrites to a missing named export. Update webpackSafeExternalRequire.`)
        }
      }
    }
  },
})

// These modules share the `lib` chunk. Rolldown would also pull in everything they
// import; keeping the group to this list matches the previous manualChunks config.
const libModules = new Set([
  resolve(rootDir, 'app/javascript/dashboard.js'),
  resolve(rootDir, 'app/javascript/plugins.js'),
  resolve(rootDir, 'app/javascript/tokens.js'),
  resolve(rootDir, 'app/javascript/theme.js'),
])

export default defineConfig({
  optimizeDeps: {
    exclude: ['tiptap/react'],
  },
  build: {
    // Lazy chunks are re-bundled and renamed by consumers, so preloading our own chunk paths would 404
    modulePreload: false,
    // Keep min/max media queries in the published CSS for Nitro's SassC asset pipeline.
    cssTarget: 'chrome99',
    minify: isProduction ? 'terser' : false,
    terserOptions: {
      mangle: false,
      compress: false,
    },
    // vite-plugin-ruby reads rollupOptions and copies them onto rolldownOptions,
    // with this output config winning over the plugin defaults. Vite 8 builds from that copy.
    rollupOptions: {
      // The plugin also marks these packages external. Listing them in `external` too
      // makes Rolldown skip the plugin and leave require() in the browser bundle.
      plugins: [esmExternalRequirePlugin({ external })],
      preserveEntrySignatures: 'strict',
      input: {
        'chunks/vendor.js': resolve(rootDir, 'app/entrypoints/playbook.js'),
        'charts.js': resolve(rootDir, 'app/entrypoints/playbook-charts.js'),
        'advanced-table.js': resolve(rootDir, 'app/entrypoints/playbook-advanced-table.js'),
      },
      output: {
        assetFileNames: (asset) => {
          const name = asset.names?.[0] ?? asset.name
          if (name?.endsWith('.css')) {
            const updatedName = name.replace('entrypoints/', '')
            if (updatedName.charAt(0) === '_') return `styles/${name.slice(1)}`
            return updatedName
          }
          return 'assets/[name].[ext]'
        },
        entryFileNames: (chunk) => {
          const name = chunk.name ?? chunk.names?.[0] ?? ''
          let updatedName = `${name.replace('entrypoints/', '')}`
          const [fileName, ext] = updatedName.split('.')
          if (['tsx', 'ts', 'jsx'].includes(ext)) updatedName = `${fileName}.js`
          return updatedName
        },
        chunkFileNames: 'chunks/[name]-[hash].js',
        dir: resolve(rootDir, 'dist'),
        sourcemap: !isProduction,
        // Function form still places only these modules in `lib`. Rolldown's group
        // equivalent also pulls in their imports, which conflicts with strict entry signatures.
        manualChunks: (id) => {
          const cleanId = id.split('?')[0]
          // Token CSS modules have to share the lib chunk so their CSS is emitted as lib.css
          // and folded into playbook.css. Left on their own, Rolldown names that asset playbook2.css.
          if (libModules.has(cleanId)) return 'lib'
          if (cleanId.includes('/tokens/exports/') && cleanId.endsWith('.module.scss')) return 'lib'
        },
      },
    },
  },
  css: {
    modules: {
      generateScopedName: '[name]__[local]___[hash:base64:5]',
    }
  },
  plugins: [
    react(),
    RubyPlugin(),
    {
      name: 'copy-scss-tokens',
      async generateBundle() {
        const tokenDir = resolve(rootDir, 'app/pb_kits/playbook/tokens')
        const entries = await readdir(tokenDir, { withFileTypes: true })
        for (const entry of entries) {
          if (!entry.isFile() || !entry.name.endsWith('.scss')) continue

          this.emitFile({
            type: 'asset',
            fileName: `tokens/${entry.name.slice(0, -5).replace('_', '')}.scss`,
            source: await readFile(resolve(tokenDir, entry.name)),
          })
        }
      },
    },
    consolidate({
      groups: [
        {
            files: [
              resolve(rootDir, 'dist/playbook.css'),
              resolve(rootDir, 'dist/lib.css'),
            ],
            outputFile: resolve(rootDir, 'dist/playbook.css'),
        }
      ],
    }),
    cssUrl(),
    preloadHelper(),
    externalRuntimeGuard(),
    webpackSafeExternalRequire(),
  ],
  resolve: {
    dedupe: ['playbook'],
    alias: {
      'kits': resolve(rootDir, 'app/pb_kits/playbook'),
      'tokens': resolve(rootDir, 'app/pb_kits/playbook/tokens'),
      'utilities': resolve(rootDir, 'app/pb_kits/playbook/utilities'),
      'playbook-ui': resolve(rootDir, 'app/entrypoints/playbook'),
    },
  },
})
