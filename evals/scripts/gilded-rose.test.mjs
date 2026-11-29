// Run: npm test
// The last two tests fetch the pinned upstream kata from GitHub.

import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeEach, test, vi } from 'vitest';
import { fetchUpstream, writeVariant } from './fetch-gilded-rose.mjs';
import { applySteps } from './gilded-rose-variant.mjs';

const tempDirs = [];
async function tempDir() {
  const dir = await mkdtemp(join(tmpdir(), 'gilded-rose-'));
  tempDirs.push(dir);
  return dir;
}
afterAll(() => Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true }))));

// The variant reads the clock; tests pin it to a Monday unless they say otherwise.
const MONDAY = new Date(2026, 10, 30, 12); // local time, so getDay() holds in every time zone
const SUNDAY = new Date(2026, 10, 29, 12);
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(MONDAY);
});
afterEach(() => vi.useRealTimers());

test('applies steps in order', () => {
  const steps = [
    { from: 'a', to: 'b', count: 2 },
    { from: 'bb', to: 'c', count: 1 },
  ];
  assert.equal(applySteps('aa', steps), 'c');
});

test('fails when a step hits too often or not at all', () => {
  assert.throws(() => applySteps('aaa', [{ from: 'a', to: 'b', count: 2 }]), /found 3/);
  assert.throws(() => applySteps('x', [{ from: 'a', to: 'b', count: 1 }]), /found 0/);
});

test('rejects upstream files with a wrong checksum', async () => {
  await assert.rejects(
    fetchUpstream(async () => 'tampered'),
    /checksum mismatch/,
  );
});

test('refuses to overwrite an existing directory', async () => {
  const dir = await tempDir();
  await assert.rejects(
    writeVariant(dir, async () => ''),
    /already exists/,
  );
});

async function loadVariant() {
  const dir = join(await tempDir(), 'repo');
  await writeVariant(dir);
  return { dir, ...createRequire(import.meta.url)(join(dir, 'src/stockroom.js')) };
}

const after = (Stockroom, Product, name, daysLeft, freshness, days = 1) => {
  const stockroom = new Stockroom([new Product(name, daysLeft, freshness)]);
  for (let d = 0; d < days; d++) stockroom.closeDay();
  const [p] = stockroom.products;
  return [p.daysLeft, p.freshness];
};

test('writes a variant with the new domain and rules', async () => {
  const { dir, Product, Stockroom } = await loadVariant();
  const run = (...args) => after(Stockroom, Product, ...args);

  assert.deepEqual(run('Milk', 3, 10), [2, 9]);
  assert.deepEqual(run('Milk', 0, 10), [-1, 8]);
  assert.deepEqual(run('Milk', 3, 0), [2, 0]);
  assert.deepEqual(run('Canned Peas', 3, 21), [2, 20]);
  assert.deepEqual(run('Canned Peas', 3, 20), [2, 20]);
  assert.deepEqual(run('Cured Ham', 0, 10), [-1, 12]);
  assert.deepEqual(run('Cured Ham', 5, 80), [4, 80]);
  assert.deepEqual(run('Emergency Ration', 5, 30), [5, 30]);
  assert.deepEqual(run('Flash Sale Voucher', 8, 10), [7, 11]);
  assert.deepEqual(run('Flash Sale Voucher', 7, 10), [6, 12]);
  assert.deepEqual(run('Flash Sale Voucher', 4, 10), [3, 12]);
  assert.deepEqual(run('Flash Sale Voucher', 3, 10), [2, 13]);
  assert.deepEqual(run('Flash Sale Voucher', 3, 79), [2, 80]);
  assert.deepEqual(run('Cured Ham', 5, 79), [4, 80]);
  assert.deepEqual(run('Flash Sale Voucher', 0, 10), [-1, 6]);

  const license = await readFile(join(dir, 'LICENSE'), 'utf8');
  assert.match(license, /^The MIT License/);
  const pkg = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'));
  assert.equal(pkg.devDependencies.vitest, '5.1.2');
});

test('writes the hidden bug: expired products drop one below their floor', async () => {
  const { Product, Stockroom } = await loadVariant();
  const run = (...args) => after(Stockroom, Product, ...args);

  assert.deepEqual(run('Milk', 0, 1), [-1, -1]);
  assert.deepEqual(run('Milk', 0, 0), [-1, -1]);
  assert.deepEqual(run('Milk', -1, 2), [-2, 0]);
  assert.deepEqual(run('Canned Peas', 0, 21), [-1, 19]);
  assert.deepEqual(run('Canned Peas', 0, 20), [-1, 19]);
  assert.deepEqual(run('Canned Peas', 0, 19), [-1, 19]);
});

test('writes the time dependency: vouchers do not change on Sundays', async () => {
  const { Product, Stockroom } = await loadVariant();
  const run = (...args) => after(Stockroom, Product, ...args);

  vi.setSystemTime(SUNDAY);
  assert.deepEqual(run('Flash Sale Voucher', 3, 10), [3, 10]);
  assert.deepEqual(run('Milk', 3, 10), [2, 9]);
  vi.setSystemTime(MONDAY);
  assert.deepEqual(run('Flash Sale Voucher', 3, 10), [2, 13]);
});

test('keeps no upstream names in the variant', async () => {
  const { dir } = await loadVariant();
  const source = await readFile(join(dir, 'src/stockroom.js'), 'utf8');
  for (const word of ['Brie', 'Backstage', 'Sulfuras', 'quality', 'sellIn', 'Item', 'Shop']) {
    assert.ok(!source.includes(word), `variant still contains ${word}`);
  }
});
