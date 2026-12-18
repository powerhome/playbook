// Vite wraps dynamic import() calls in its __vitePreload helper. Shipped inside our prebuilt dist,
// that helper collides with the one a consumer's Vite injects when it re-bundles the file (its
// duplicate check looks for `const __vitePreload =`, which minification breaks), failing the build
// with `Identifier "__vitePreload" has already been declared`. Renaming ours lets the consumer's
// bundler wrap the plain import() calls with its own helper and chunk paths. The new name keeps the
// same length so source map columns stay accurate.
//
// The helper preloads a lazy chunk's dependencies, but we build with modulePreload: false, so every
// call passes an empty list. Vite's version still uses import.meta, which CommonJS test runners in
// consuming apps (Jest, Mocha with @babel/register) can't parse once a lazy import is reachable from
// the React entry. Replace it with one that just runs the import.
//
// The build fails if either assumption stops holding, so it can't break consumers quietly:
// - import.meta in the output: e.g. a Vite upgrade renamed the helper's module and ours isn't used.
// - A lazy import with dependencies to preload (Vite writes them as __vite__mapDeps([...])), which
//   our helper would skip, e.g. a lazily loaded file that imports CSS.
const PRELOAD_HELPER_ID = '\0vite/preload-helper.js'
const PRELOAD_HELPER_CODE = 'export const __vitePreload = (baseModule) => baseModule()'

const checkChunk = (context, file) => {
  if (file.code.includes('import.meta')) {
    context.error(`${file.fileName} uses import.meta, which CommonJS test runners in consuming apps can't parse. Check that preload-helper-plugin still replaces Vite's preload helper.`)
  }
  if (file.code.includes('__vite__mapDeps')) {
    context.error(`${file.fileName} has a lazy import with dependencies to preload, which our preload helper skips. Remove them (e.g. a CSS import in the lazy file) or update preload-helper-plugin.`)
  }
}

function preloadHelper() {
    return {
        name: 'preloadHelper',
        load: {
          order: 'pre',
          handler(id) {
            if (id === PRELOAD_HELPER_ID) return PRELOAD_HELPER_CODE
          },
        },
        generateBundle: {
          order: 'post',
          handler(_options, bundle) {
            Object.values(bundle).forEach((file) => {
              if (file.type !== 'chunk') return
              checkChunk(this, file)
              file.code = file.code.replaceAll('__vitePreload', '__pbViPreload')
            })
          },
        },
    }
}

module.exports = preloadHelper
