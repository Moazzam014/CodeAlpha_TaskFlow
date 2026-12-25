import globals from "globals";
import react from "eslint-plugin-react";
export default [
  { ignores: ["**/dist/**"] },
  {
    files: ["**/*.{js,jsx}"],
    plugins: { react },
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      "react/jsx-uses-react": "error",
      "react/jsx-uses-vars": "error",
      "no-unused-vars": "error",
      "no-undef": "error",
      "no-unreachable": "error",
    },
  },
];
