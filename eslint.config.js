// Playbook's ESLint config. The base and TypeScript rules come from
// @powerhome/eslint-config 0.1.0, which Playbook now owns.
const { fixupPluginRules } = require("@eslint/compat")
const js = require("@eslint/js")
const react = require("eslint-plugin-react")
const reactHooks = require("eslint-plugin-react-hooks")
const globals = require("globals")
const tseslint = require("typescript-eslint")

const tsFiles = ["**/*.ts", "**/*.tsx"]

// eslint-plugin-react 7.37 calls context methods that ESLint 10 removed,
// such as context.getFilename(); @eslint/compat adds them back
const reactPlugin = fixupPluginRules(react)

module.exports = [
  {
    name: "playbook/files",
    files: ["**/*.js", "**/*.jsx", "**/*.mjs", "**/*.cjs", ...tsFiles],
  },
  {
    name: "playbook/ignores",
    ignores: [
      "**/*.d.ts",
      "**/coverage/",
      // Consumer-facing drafts, which eslintrc never linted (it skipped .mjs)
      "docs/",
      "**/flow-typed/",
      "playbook/dist/",
      "playbook/fonts/",
      // Unrouted building block pages: no route or import reaches them
      "playbook-website/app/views/building_blocks/",
      // eslintrc skipped dotfiles and dot-directories; flat config doesn't
      "**/.*",
    ],
  },
  js.configs.recommended,
  { ...react.configs.flat.recommended, plugins: { react: reactPlugin } },
  {
    name: "playbook/react-hooks",
    plugins: { "react-hooks": reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    name: "playbook/base",
    linterOptions: {
      // ESLint 9 started reporting unused disable comments by default
      reportUnusedDisableDirectives: "off",
    },
    languageOptions: {
      sourceType: "module",
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
      globals: {
        ...globals.browser,
        ...globals.es2015,
        ...globals.node,
        ...globals.mocha,
      },
    },
    settings: {
      react: { version: "detect" },
    },
    rules: {
      "no-console": 1,
      // New in ESLint 10's recommended set; warnings until the findings
      // are fixed, because each fix changes runtime behavior
      "no-useless-assignment": 1,
      "preserve-caught-error": 1,
      // ESLint 9 changed caughtErrors' default from "none" to "all"
      "no-unused-vars": [2, { caughtErrors: "none" }],
      "no-restricted-globals": [1, { name: "moment" }],
      "no-use-before-define": [2, { functions: true, classes: true }],
      "react/forbid-prop-types": 2,
      "react/jsx-boolean-value": 2,
      "react/jsx-closing-bracket-location": 1,
      "react/jsx-curly-spacing": 2,
      "react/jsx-handler-names": 2,
      "react/jsx-indent-props": 2,
      "react/jsx-key": 2,
      "react/jsx-max-props-per-line": 2,
      "react/jsx-no-bind": 0,
      "react/jsx-no-literals": 1,
      "react/jsx-no-undef": [2, { allowGlobals: true }],
      "react/jsx-pascal-case": 2,
      "react/jsx-sort-props": 2,
      "react/jsx-wrap-multilines": 2,
      "react/no-danger": 1,
      "react/no-did-mount-set-state": 2,
      "react/no-did-update-set-state": 2,
      "react/no-multi-comp": 1,
      "react/no-set-state": 1,
      "react/prefer-es6-class": 2,
      "react/prop-types": 1,
      "react/self-closing-comp": 2,
      "react/sort-comp": 1,
    },
  },
  {
    name: "playbook/cjs",
    files: ["**/*.cjs"],
    languageOptions: { sourceType: "commonjs" },
  },
  {
    name: "playbook/tests",
    files: ["**/*.test.{js,jsx,mjs,ts,tsx}"],
    languageOptions: { globals: globals.jest },
  },
  {
    // Formerly playbook/.eslintrc.json
    name: "playbook/kits",
    files: ["playbook/**"],
    languageOptions: {
      globals: {
        expect: "readonly",
        jest: "readonly",
      },
    },
    rules: {
      "no-restricted-globals": 1,
      "no-use-before-define": [1, { functions: true, classes: true }],
    },
  },
  ...tseslint.configs.recommended.map(config => ({ ...config, files: tsFiles })),
  {
    name: "playbook/typescript",
    files: tsFiles,
    rules: {
      "no-use-before-define": 0,
      "@typescript-eslint/no-array-constructor": 0,
      "@typescript-eslint/no-var-requires": 0,
      "@typescript-eslint/no-use-before-define": [2, { functions: true, classes: true }],
      // typescript-eslint 8 made these errors or dropped them from its
      // recommended set; keep the severities from typescript-eslint 5
      "@typescript-eslint/no-explicit-any": 1,
      "@typescript-eslint/no-non-null-assertion": 1,
      "@typescript-eslint/no-unused-expressions": 1,
      "@typescript-eslint/no-unused-vars": [1, { caughtErrors: "none" }],
    },
  },
]
