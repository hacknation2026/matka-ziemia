import { defineConfig } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { ignores, prettier } from "../../eslint.config.mjs";

const eslintConfig = defineConfig([
  ignores,
  ...nextVitals,
  ...nextTs,
  prettier,
]);

export default eslintConfig;
