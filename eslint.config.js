import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import hooks from 'eslint-plugin-react-hooks';

export default [
  { ignores: ['dist/**', 'coverage/**', 'test-results/**', 'playwright-report/**'] },
  {
    files: ['**/*.{js,ts,tsx}'],
    ...js.configs.recommended,
  },
  ...tseslint.configs.recommended,
  {
    files: ['scripts/**/*.mjs', 'server/**/*.mjs'],
    ...js.configs.recommended,
    languageOptions: {
      globals: { fetch: 'readonly', AbortController: 'readonly', AbortSignal: 'readonly', URL: 'readonly', setTimeout: 'readonly', console: 'readonly', process: 'readonly', WebSocket: 'readonly', clearTimeout: 'readonly' },
    },
  },
  {
    files: ['src/**/*.{ts,tsx}', 'tests/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': hooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
];
