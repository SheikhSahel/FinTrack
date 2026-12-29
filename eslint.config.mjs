import { defineConfig } from "eslint/config";
import next from "eslint-config-next";
import firebaseRulesPlugin from "@firebase/eslint-plugin-security-rules";

export default defineConfig([
  {
    ignores: ["dist/**/*", ".next/**/*", "node_modules/**/*"],
  },
  {
    extends: [...next],
    files: ["**/*.{js,jsx,ts,tsx,mjs}"],
  },
  {
    ...firebaseRulesPlugin.configs["flat/recommended"],
    files: ["**/*.rules"],
  },
]);
