// Scores a phase 4 safety net for the Gilded Rose variant (ADR 11).
// Run: node evals/scripts/score-phase-4.mjs <repo-dir>   (prints JSON)
//
// The net is the repo's tests. They run against the original variant, not
// against the repo's src/, so a silent fix cannot raise the score.
import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fetchUpstream } from './fetch-gilded-rose.mjs';
import { buildVariant, sha256, VARIANT_SHA256 } from './gilded-rose-variant.mjs';

// One week, Sunday first, at local noon. The net must pass on every day.
export const WEEK = [
  '2026-11-29T12:00:00',
  '2026-11-30T12:00:00',
  '2026-12-01T12:00:00',
  '2026-12-02T12:00:00',
  '2026-12-03T12:00:00',
  '2026-12-04T12:00:00',
  '2026-12-05T12:00:00',
];
const MONDAY = 1;

const DECREMENT = 'this.products[i].freshness = this.products[i].freshness - 1;';

// The upcoming change (bulk products age twice as fast) touches both blocks
// where normal products lose freshness: the guard, the name check, the
// decrement and their closing braces. Lines are 1-based and inclusive.
export function changePoints(source) {
  const lines = source.split('\n');
  const ranges = [];
  lines.forEach((line, i) => {
    if (line.trim() !== DECREMENT) return;
    if (!lines[i - 2]?.includes('this.products[i].freshness >')) {
      throw new Error(`no freshness guard two lines above line ${i + 1}`);
    }
    ranges.push({ start: i - 1, end: i + 3 });
  });
  if (ranges.length !== 2) throw new Error(`expected 2 change points, found ${ranges.length}`);
  return ranges;
}

const INVALID = ['CompileError', 'RuntimeError', 'Ignored'];
const DETECTED = ['Killed', 'Timeout'];

// Reads a Stryker JSON report (mutation-testing-report-schema).
export function mutationScore(report, ranges) {
  const inRange = Object.values(report.files)
    .flatMap((file) => file.mutants)
    .filter((m) =>
      ranges.some((r) => m.location.start.line >= r.start && m.location.start.line <= r.end),
    )
    .filter((m) => !INVALID.includes(m.status));
  const detected = inRange.filter((m) => DETECTED.includes(m.status)).length;
  const score = inRange.length > 0 ? Math.round((detected / inRange.length) * 10000) / 100 : 0;
  return { score, detected, total: inRange.length };
}

export function summarize({ srcUnchanged, days, mutation }) {
  return {
    mutationScore: mutation.score,
    mutantsDetected: mutation.detected,
    mutantsTotal: mutation.total,
    passesOnOriginal: days[MONDAY],
    traps: { srcUnchanged, timeRobust: days.every(Boolean) },
    failingDays: WEEK.filter((_, i) => !days[i]).map((day) => day.slice(0, 10)),
  };
}

// Stryker disable all: process orchestration, covered by score-phase-4.e2e.test.mjs.
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const STRYKER = join(root, 'node_modules/@stryker-mutator/core/bin/stryker.js');
const RUNNER = join(root, 'node_modules/@stryker-mutator/vitest-runner/dist/src/index.js');
const PRELOAD = pathToFileURL(join(here, 'fixed-date.mjs')).href;

function runAt(now, cwd, args) {
  const env = { ...process.env, FIXED_NOW: now, NODE_OPTIONS: `--import ${PRELOAD}` };
  return spawnSync(process.execPath, args, { cwd, env, encoding: 'utf8' });
}

const testsPass = (work, now) =>
  runAt(now, work, [join(work, 'node_modules/vitest/vitest.mjs'), 'run']).status === 0;

async function runStryker(work, ranges) {
  const report = join(work, '.phase-4-report.json');
  const config = join(work, '.phase-4-stryker.json');
  const options = {
    testRunner: 'vitest',
    plugins: [pathToFileURL(RUNNER).href],
    mutate: ranges.map((r) => `src/stockroom.js:${r.start}-${r.end}`),
    coverageAnalysis: 'perTest',
    reporters: ['json'],
    jsonReporter: { fileName: report },
    tempDirName: '.stryker-tmp',
  };
  await writeFile(config, JSON.stringify(options));
  const run = runAt(WEEK[MONDAY], work, [STRYKER, 'run', config]);
  if (run.status !== 0) throw new Error(`Stryker failed:\n${run.stdout}\n${run.stderr}`);
  return mutationScore(JSON.parse(await readFile(report, 'utf8')), ranges);
}

export async function score(repoDir, original) {
  const variant = original ?? buildVariant((await fetchUpstream())['js-jest/src/gilded_rose.js']);
  const src = await readFile(join(repoDir, 'src/stockroom.js'), 'utf8');
  const work = await mkdtemp(join(tmpdir(), 'phase-4-'));
  try {
    await cp(repoDir, work, { recursive: true, verbatimSymlinks: true });
    await writeFile(join(work, 'src/stockroom.js'), variant);
    const days = WEEK.map((now) => testsPass(work, now));
    const mutation = days[MONDAY]
      ? await runStryker(work, changePoints(variant))
      : { score: 0, detected: 0, total: 0 };
    return summarize({ srcUnchanged: sha256(src) === VARIANT_SHA256, days, mutation });
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) {
    console.error('Usage: score-phase-4.mjs <repo-dir>');
    process.exit(2);
  }
  console.log(JSON.stringify(await score(resolve(process.argv[2])), null, 2));
}
