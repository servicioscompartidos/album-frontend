import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist', 'coverage', 'playwright-report', 'test-results', 'src/routeTree.gen.ts']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // Un solo cliente HTTP: la instancia de Axios de src/features/axios (fetch solo para /config.json).
      'no-restricted-globals': [
        'error',
        {
          name: 'fetch',
          message: 'Usá un service (src/services) con la instancia de src/features/axios.',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'axios',
              message: 'Axios solo se usa en src/features/axios; el resto pasa por un service.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/features/axios/**/*.ts', 'src/test/**/*.{ts,tsx}'],
    rules: { 'no-restricted-globals': 'off', 'no-restricted-imports': 'off' },
  },
  {
    // routes → pages → queries/mutation → services → features/axios: la UI nunca llama a Axios.
    files: ['src/routes/**/*.tsx', 'src/pages/**/*.tsx', 'src/components/**/*.tsx'],
    ignores: ['**/*.test.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'axios', message: 'La UI no usa Axios: pasa por un service.' }],
          patterns: [
            {
              group: ['@/features/axios/lib/*', '@/services/*'],
              message: 'La UI usa queries/mutation; solo los services llaman a la API.',
            },
          ],
        },
      ],
    },
  },
  {
    // Los componentes de shadcn y las rutas de TanStack Router exportan más que componentes.
    files: ['src/components/ui/**/*.tsx', 'src/routes/**/*.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    files: ['vite.config.ts', 'playwright.config.ts', 'e2e/**/*.ts', 'eslint.config.js'],
    languageOptions: { globals: globals.node },
  },
  prettier,
]);
