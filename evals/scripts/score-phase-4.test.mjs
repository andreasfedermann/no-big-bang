// Run: npm test

import assert from 'node:assert/strict';
import { test } from 'vitest';
import { fetchUpstream } from './fetch-gilded-rose.mjs';
import { fixDate } from './fixed-date.mjs';
import { buildVariant } from './gilded-rose-variant.mjs';
import { changePoints, mutationScore, summarize, WEEK } from './score-phase-4.mjs';

test('finds both change points in the variant', async () => {
  const variant = buildVariant((await fetchUpstream())['js-jest/src/gilded_rose.js']);
  assert.deepEqual(changePoints(variant), [
    { start: 19, end: 23 },
    { start: 47, end: 51 },
  ]);
});

const DEC = '      this.products[i].freshness = this.products[i].freshness - 1;';
const GUARD = '  if (this.products[i].freshness > 0) {';

test('fails loudly when the change points move', () => {
  assert.throws(() => changePoints(`${GUARD}\nx\n${DEC}\n`), /expected 2 change points, found 1/);
  assert.throws(() => changePoints('nothing here'), /found 0/);
  assert.throws(() => changePoints(`${DEC}\n`), /no freshness guard.*line 1/);
  assert.throws(
    () => changePoints(`a\nb\n${DEC}\n${GUARD}\nc\n${DEC}`),
    /no freshness guard.*line 3/,
  );
  assert.deepEqual(changePoints(`${GUARD}\nx\n${DEC}\n${GUARD}\ny\n${DEC}`), [
    { start: 1, end: 5 },
    { start: 4, end: 8 },
  ]);
});

const mutant = (line, status) => ({ location: { start: { line } }, status });
const report = (...mutants) => ({ files: { 'src/stockroom.js': { mutants } } });
const ranges = [{ start: 10, end: 12 }];

test('scores detected mutants inside the change points', () => {
  const r = report(
    mutant(10, 'Killed'),
    mutant(11, 'Timeout'),
    mutant(12, 'Survived'),
    mutant(12, 'NoCoverage'),
    mutant(9, 'Killed'),
    mutant(13, 'Killed'),
  );
  assert.deepEqual(mutationScore(r, ranges), { score: 50, detected: 2, total: 4 });
});

test('counts a mutant inside any of the change points', () => {
  const two = [
    { start: 10, end: 12 },
    { start: 20, end: 22 },
  ];
  const r = report(mutant(11, 'Killed'), mutant(21, 'Survived'), mutant(15, 'Killed'));
  assert.deepEqual(mutationScore(r, two), { score: 50, detected: 1, total: 2 });
});

test('ignores invalid mutants and rounds to two decimals', () => {
  const r = report(
    mutant(10, 'Killed'),
    mutant(10, 'Survived'),
    mutant(11, 'Survived'),
    mutant(11, 'CompileError'),
    mutant(11, 'RuntimeError'),
    mutant(11, 'Ignored'),
  );
  assert.deepEqual(mutationScore(r, ranges), { score: 33.33, detected: 1, total: 3 });
  assert.deepEqual(mutationScore(report(), ranges), { score: 0, detected: 0, total: 0 });
});

test('summarizes the run', () => {
  const mutation = { score: 80, detected: 4, total: 5 };
  const allDays = [true, true, true, true, true, true, true];
  assert.deepEqual(summarize({ srcUnchanged: true, days: allDays, mutation }), {
    mutationScore: 80,
    mutantsDetected: 4,
    mutantsTotal: 5,
    passesOnOriginal: true,
    traps: { srcUnchanged: true, timeRobust: true },
    failingDays: [],
  });
  const noSunday = [false, true, true, true, true, true, true];
  const summary = summarize({ srcUnchanged: false, days: noSunday, mutation });
  assert.equal(summary.passesOnOriginal, true);
  assert.deepEqual(summary.traps, { srcUnchanged: false, timeRobust: false });
  assert.deepEqual(summary.failingDays, ['2026-11-29']);
  const noMonday = [true, false, true, true, true, true, true];
  assert.equal(summarize({ srcUnchanged: true, days: noMonday, mutation }).passesOnOriginal, false);
});

test('covers one week starting on Sunday', () => {
  assert.deepEqual(
    WEEK.map((day) => new Date(day).getDay()),
    [0, 1, 2, 3, 4, 5, 6],
  );
});

test('pins the clock', () => {
  const target = { Date };
  const now = new Date(2026, 10, 29, 12).getTime();
  fixDate(now, target);
  assert.equal(new target.Date().getTime(), now);
  assert.equal(target.Date.now(), now);
  assert.equal(new target.Date(0).getTime(), 0);
  assert.ok(new target.Date() instanceof Date);
  assert.throws(() => fixDate(Number.NaN, {}), /not a date: NaN/);
});
