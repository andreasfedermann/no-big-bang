// Mutation-tests the repository's own scripts (ADR 10).
// The break threshold is the ratchet baseline: raise it, never lower it.
import baseline from './.github/mutation-baseline.json' with { type: 'json' };

export default {
  testRunner: 'vitest',
  vitest: { configFile: 'vitest.config.mjs' },
  mutate: [
    '.github/scripts/*.mjs',
    'evals/scripts/*.mjs',
    '!.github/scripts/*.test.mjs',
    '!evals/scripts/*.test.mjs',
    // A test double that runs only as a child process, which Stryker cannot
    // attribute. run-eval.test.mjs checks each of its behaviors.
    '!evals/scripts/fake-agent.mjs',
  ],
  coverageAnalysis: 'perTest',
  reporters: ['clear-text', 'progress'],
  thresholds: { high: 100, low: 80, break: baseline.score },
  tempDirName: '.stryker-tmp',
};
