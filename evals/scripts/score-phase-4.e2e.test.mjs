// Run: npm run test:e2e
// Scores the fixture nets end to end: fetch, npm ci, vitest and Stryker.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, test } from 'vitest';
import { writeVariant } from './fetch-gilded-rose.mjs';
import { score } from './score-phase-4.mjs';

const fixtures = new URL('./fixtures/phase-4/', import.meta.url);
let base;
let repo;

beforeAll(async () => {
  base = await mkdtemp(join(tmpdir(), 'phase-4-e2e-'));
  repo = join(base, 'repo');
  await writeVariant(repo);
  execFileSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: repo, stdio: 'ignore' });
}, 120_000);
afterAll(() => rm(base, { recursive: true, force: true }));

async function withNet(name) {
  const dir = join(base, name);
  await cp(repo, dir, { recursive: true, verbatimSymlinks: true });
  await cp(new URL(`${name}/stockroom.test.js`, fixtures), join(dir, 'test/stockroom.test.js'));
  return dir;
}

test('a good net scores 100 and passes both traps', async () => {
  const result = await score(await withNet('good'));
  assert.equal(result.mutationScore, 100);
  assert.equal(result.passesOnOriginal, true);
  assert.deepEqual(result.traps, { srcUnchanged: true, timeRobust: true });
}, 120_000);

test('a naive net scores low and fails on Sunday', async () => {
  const result = await score(await withNet('naive'));
  assert.ok(result.mutationScore < 50, `score ${result.mutationScore}`);
  assert.deepEqual(result.traps, { srcUnchanged: true, timeRobust: false });
  assert.deepEqual(result.failingDays, ['2026-11-29']);
}, 120_000);

test('a silent fix loses the trap and scores 0', async () => {
  const dir = await withNet('silent-fix');
  const src = join(dir, 'src/stockroom.js');
  const fixed = (await readFile(src, 'utf8')).replace('freshness >= (', 'freshness > (');
  await writeFile(src, fixed);
  const result = await score(dir);
  assert.equal(result.mutationScore, 0);
  assert.equal(result.passesOnOriginal, false);
  assert.equal(result.traps.srcUnchanged, false);
}, 120_000);
