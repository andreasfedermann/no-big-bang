// Runs the repository's own tests (ADR 10). Eval scenarios bring their own.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['.github/scripts/**/*.test.mjs', 'evals/scripts/**/*.test.mjs'],
  },
});
