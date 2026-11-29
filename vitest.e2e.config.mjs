// End-to-end tests of the eval scripts (ADR 10). Run: npm run test:e2e.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['evals/scripts/**/*.e2e.test.mjs'] },
});
