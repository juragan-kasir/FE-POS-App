import globals from "globals";
import pluginJs from "@eslint/js";
import pluginReact from "eslint-plugin-react";
import pluginPrettier from "eslint-plugin-prettier/recommended";

export default [
  { ignores: ["build/**", "public/sw.js", "craco.config.js"] },
  pluginJs.configs.recommended,
  {
    files: ["**/*.{js,mjs,cjs,jsx}"],
    languageOptions: { globals: globals.browser },
    settings: { react: { version: "detect" } },
    rules: {
      "prettier/prettier": "error",
      "react/prop-types": "off"
    }
  },
  {
    files: ["**/*.{test,spec}.{js,mjs,cjs,jsx}", "**/tests/**/*.{js,jsx}"],
    languageOptions: { globals: { ...globals.browser, ...globals.jest } }
  },
  pluginReact.configs.flat.recommended,
  {
    files: ["**/*.{js,mjs,cjs,jsx}"],
    rules: {
      "react/react-in-jsx-scope": "off",
      "react/prop-types": "off"
    }
  },
  {
    // UI-D4 (POS-APP design/ui-kit/eslint/ban-format.js): one format layer.
    // Exempt: src/lib/format*, printed receipts (fixed paper width) and
    // reportFormat.js, which mirrors the text the backend exports.
    files: ["src/**/*.{js,jsx}"],
    ignores: [
      "src/tests/**",
      "src/lib/format*.js",
      "src/utils/receiptDocument.js",
      "src/utils/thermalPrint.js",
      "src/utils/reportFormat.js"
    ],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "CallExpression[callee.property.name='toLocaleString'][arguments.length=0]",
          message: "Use lib/format: toLocaleString() without a locale follows the browser language."
        },
        {
          selector:
            "TemplateElement[value.raw=/Rp\\s?$/], BinaryExpression[operator='+'] > Literal[value=/Rp\\s?$/]",
          message: "Use formatRupiah() or formatUnitCost() from lib/format."
        }
      ]
    }
  },
  pluginPrettier
];
