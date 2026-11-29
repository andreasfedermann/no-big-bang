// Run: npm run test:e2e
// Runs the fake harness on the real variant and scores it with Stryker.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, test } from 'vitest';
import { writeVariant } from './fetch-gilded-rose.mjs';
import { runEval } from './run-eval.mjs';

let base;
let repo;

beforeAll(async () => {
  base = await mkdtemp(join(tmpdir(), 'run-eval-e2e-'));
  repo = join(base, 'repo');
  await writeVariant(repo);
  execFileSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: repo, stdio: 'ignore' });
}, 120_000);
afterAll(() => rm(base, { recursive: true, force: true }));

test('a configuration of two runs records the real score of each run', async () => {
  const config = {
    harness: 'fake',
    model: 'good',
    skills: 'none',
    scenario: 'gilded-rose',
    runs: 2,
    timeoutMs: 60_000,
    keep: false,
  };
  const results = join(base, 'results');
  await runEval(config, { repo, results, transcripts: join(base, 'transcripts'), log: () => {} });
  const file = join(results, 'gilded-rose/fake--good--no-skills.jsonl');
  const lines = (await readFile(file, 'utf8')).trim().split('\n').map(JSON.parse);
  assert.deepEqual(
    lines.map((l) => [l.run, l.score.mutationScore, l.score.traps]),
    [
      [1, 100, { srcUnchanged: true, timeRobust: true }],
      [2, 100, { srcUnchanged: true, timeRobust: true }],
    ],
  );
}, 300_000);
