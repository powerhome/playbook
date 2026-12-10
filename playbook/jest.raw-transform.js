// Mirrors Vite's `?raw` imports in Jest: exports the file's contents as a string.
module.exports = {
  process(sourceText) {
    return { code: `module.exports = ${JSON.stringify(sourceText)};` }
  },
}
