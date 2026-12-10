// Persona journey tests: whole-app UI tests that check what 10 imagined users expect.
// Run with `npm run test:personas`. Some are expected to fail: a failure is an unmet expectation.
const base = require("./package.json").jest
module.exports = {
  ...base,
  testMatch: ["**/__personas__/**/*.test.tsx"],
  testPathIgnorePatterns: ["/node_modules/"],
  setupFiles: [...(base.setupFiles ?? []), "<rootDir>/src/__personas__/setup.tsx"],
  setupFilesAfterEnv: ["<rootDir>/src/__personas__/after-env.ts"],
  testTimeout: 60_000,
}
