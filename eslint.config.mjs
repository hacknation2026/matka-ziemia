import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier";
import tseslint from "typescript-eslint";

// Katalogi z kodem generowanym – nie lintujemy ich w żadnej paczce.
export const ignores = globalIgnores([
  "**/node_modules/**",
  "**/dist/**",
  "**/.next/**",
  "**/out/**",
  "**/build/**",
  "**/coverage/**",
  "**/next-env.d.ts",
]);

// Wyłącza reguły ESLinta dotyczące formatowania – formatowaniem zajmuje się Prettier.
// Musi być ostatnim elementem konfiguracji.
export { prettier };

// Wspólna baza dla kodu TypeScript (packages/shared).
// apps/web korzysta z presetu Next.js, który zawiera własny zestaw reguł TypeScript.
export default defineConfig([
  ignores,
  js.configs.recommended,
  tseslint.configs.recommended,
  prettier,
]);
