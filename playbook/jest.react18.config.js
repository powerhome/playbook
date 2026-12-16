// Runs the Jest suite on React 18 (bin/test-react-compatibility).
// React, React DOM and Testing Library come from react-versions/react-18, which has its own
// lockfile; everything else, third-party React libraries included, uses the main install.
const base = require('./jest.config.js')

const react18 = '<rootDir>/react-versions/react-18/node_modules'

module.exports = {
  ...base,
  collectCoverage: false,
  moduleNameMapper: {
    '^react$': `${react18}/react`,
    '^react/(.*)$': `${react18}/react/$1`,
    '^react-dom$': `${react18}/react-dom`,
    '^react-dom/(.*)$': `${react18}/react-dom/$1`,
    '^react-is$': `${react18}/react-is`,
    '^@testing-library/react$': `${react18}/@testing-library/react`,
    ...base.moduleNameMapper,
  },
}
