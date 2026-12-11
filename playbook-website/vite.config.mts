import { resolve } from 'path';
import Buffer from 'buffer';
import RubyPlugin from 'vite-plugin-ruby';

const rootDir = import.meta.dirname

const config = {
  optimizeDeps: {
    // MapLibre 6 loads maplibre-gl-worker.mjs beside the module at runtime.
    // Pre-bundling points that URL at .vite/deps, where the worker is missing.
    exclude: ['maplibre-gl'],
  },
  define: {
    'process.env': process.env,
    'Buffer': Buffer,
  },
  server: {
    fs: {
      // Allow serving files from one level up to the project root
      allow: resolve(rootDir, '..'),
    },
    warmup: {
      clientFiles: [
        resolve(rootDir, '../playbook/dist/playbook.css')
      ]
    }
  },
  build: {
    manifest: true,
  },
  css: {
    modules: {
      generateScopedName: '[name]__[local]___[hash:base64:5]',
    },
    preprocessorOptions: {
      scss: {
        includePaths: [
          resolve(rootDir, '../playbook/app/pb_kits/playbook'),
          resolve(rootDir, '../playbook/app/pb_kits/playbook/tokens'),
          resolve(rootDir, '../playbook/app/entrypoints'),
        ],
      }
    }
  },
  plugins: [
    RubyPlugin(),
  ],
  resolve: {
    // Kits are imported from ../playbook, which resolves packages from the repo root, where the
    // playbook package keeps React 17 and copies built for it. Resolve these from the website
    // instead, so the site and its kits share one React 18 and one copy of each React library.
    dedupe: [
      'react',
      'react-dom',
      '@powerhome/playbook-icons-react',
      '@tiptap/react',
      'highcharts-react-official',
      'react-hook-form',
    ],
    alias: {
      'fonts': resolve(rootDir, 'app/javascript/fonts'),
      'site_styles': resolve(rootDir, 'app/javascript/site_styles'),
      'components': resolve(rootDir, 'app/javascript/components'),
      'website': resolve(rootDir, 'app/javascript/components/Website'),
      'images': resolve(rootDir, 'app/javascript/images'),
      'scripts': resolve(rootDir, 'app/javascript/scripts'),
      'utils': resolve(rootDir, 'app/javascript/utilities'),
  'utilities': resolve(rootDir, '../playbook/app/pb_kits/playbook/utilities'),
  'tokens': resolve(rootDir, '../playbook/app/pb_kits/playbook/tokens'),
      'kits': resolve(rootDir, '../playbook/app/pb_kits/playbook'),
      'playbook-ui/dist/reset': resolve(rootDir, '../playbook/app/entrypoints/reset.scss'),
      'playbook-ui/dist/playbook': resolve(rootDir, '../playbook/app/entrypoints/playbook.scss'),
      'playbook-ui/dist/playbook-rails.js': resolve(rootDir, '../playbook/app/entrypoints/playbook-rails.js'),
      'playbook-ui/dist/playbook-rails-charts.js': resolve(rootDir, '../playbook/app/entrypoints/playbook-rails-charts-bindings.js'),
      'playbook-ui/dist/tokens': resolve(rootDir, '../playbook/app/pb_kits/playbook/tokens'),
      'playbook-ui/charts': resolve(rootDir, '../playbook/app/entrypoints/playbook-charts.js'),
      'playbook-ui/advanced-table': resolve(rootDir, '../playbook/app/entrypoints/playbook-advanced-table.js'),
      'playbook-ui': resolve(rootDir, '../playbook/app/entrypoints/playbook.js'),
      'playbook-tokens': resolve(rootDir, '../playbook/app/pb_kits/playbook/tokens'),
      'playbook-kits': resolve(rootDir, '../playbook/app/pb_kits/playbook'),
    },
  },
};

export default config;
