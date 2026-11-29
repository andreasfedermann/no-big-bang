// Run: npm test

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, test } from 'vitest';
import { BASELINE, compare, scoreOf } from './check-ratchet.mjs';

test('accepts an equal or higher baseline', () => {
  assert.deepEqual(compare(52, 52), []);
  assert.deepEqual(compare(52, 60), []);
});

test('rejects a lower baseline', () => {
  assert.deepEqual(compare(52, 51.9), ['mutation baseline lowered from 52 to 51.9']);
});

test('reads the score', () => {
  assert.equal(scoreOf('{ "score": 52 }'), 52);
  assert.equal(scoreOf('{ "score": 0 }'), 0);
  assert.equal(scoreOf('{ "score": 100 }'), 100);
});

test('rejects a missing or out-of-range score', () => {
  assert.throws(() => scoreOf('{}'), /got undefined/);
  assert.throws(() => scoreOf('{ "score": "52" }'), /got 52/);
  assert.throws(() => scoreOf('{ "score": -1 }'), /got -1/);
  assert.throws(() => scoreOf('{ "score": 100.1 }'), /got 100.1/);
});

// The CLI runs against a throwaway git repository.
const script = fileURLToPath(new URL('./check-ratchet.mjs', import.meta.url));
const repos = [];
afterAll(() => Promise.all(repos.map((dir) => rm(dir, { recursive: true, force: true }))));

async function repoWithBaseline(score) {
  const dir = await mkdtemp(join(tmpdir(), 'ratchet-'));
  repos.push(dir);
  const git = (...args) => execFileSync('git', args, { cwd: dir, stdio: 'ignore' });
  git('init', '-q');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'init');
  if (score !== undefined) {
    await mkdir(join(dir, '.github'));
    await writeFile(join(dir, BASELINE), JSON.stringify({ score }));
    git('add', '.');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'baseline');
  }
  return dir;
}

const run = (dir, ref) =>
  spawnSync(process.execPath, [script, ref], { cwd: dir, encoding: 'utf8' }).status;

test('CLI fails when the baseline drops', async () => {
  const dir = await repoWithBaseline(52);
  await writeFile(join(dir, BASELINE), '{ "score": 51 }');
  assert.equal(run(dir, 'HEAD'), 1);
  await writeFile(join(dir, BASELINE), '{ "score": 53 }');
  assert.equal(run(dir, 'HEAD'), 0);
});

test('CLI compares with 0 when the base has no baseline', async () => {
  const dir = await repoWithBaseline();
  await mkdir(join(dir, '.github'));
  await writeFile(join(dir, BASELINE), '{ "score": 52 }');
  assert.equal(run(dir, 'HEAD'), 0);
});

test('CLI fails on an unknown base ref', async () => {
  const dir = await repoWithBaseline(52);
  assert.notEqual(run(dir, 'no-such-ref'), 0);
});
