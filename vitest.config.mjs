// Runs the repository's own tests (ADR 10). Eval scenarios bring their own.
// End-to-end tests are slow and run separately: npm run test:e2e.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['.github/scripts/**/*.test.mjs', 'evals/scripts/**/*.test.mjs'],
    exclude: ['**/*.e2e.test.mjs', '**/node_modules/**'],
  },
});
