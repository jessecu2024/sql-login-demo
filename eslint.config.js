"use strict";

const js = require("@eslint/js");
const globals = require("globals");

module.exports = [
  js.configs.recommended,
  {
    files: ["src/js/**/*.js"],
    languageOptions: {
      sourceType: "script",
      // query.js also runs in Node for the tests, so it looks at `module`
      globals: { ...globals.browser, module: "writable" },
    },
  },
  {
    files: ["tests/**/*.js", "eslint.config.js"],
    languageOptions: { sourceType: "commonjs", globals: globals.node },
  },
];
