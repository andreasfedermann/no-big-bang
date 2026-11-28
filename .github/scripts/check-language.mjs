// Fails on non-ASCII paths and on German text in tracked files (ADR 1).
//
// A line counts as German if it contains an umlaut or sharp s, or at least
// two distinct German function words. Strings in the allowlist are removed
// first, so proper names such as "ETH Zürich" pass.
//
// Usage: node .github/scripts/check-language.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const ALLOWLIST_FILE = '.github/language-allowlist.txt';
const SELF = '.github/scripts/check-language.mjs';
const EXEMPT = new Set([SELF, ALLOWLIST_FILE]);

const UMLAUT = /[äöüÄÖÜß]/;
// Words that are common in German and rare in English text or code.
// Matched in lower case or capitalized, so "MIT" and "DAS" do not count.
const GERMAN_WORDS = new Set([
  'aber', 'auch', 'dass', 'das', 'der', 'eine', 'einen', 'ich', 'ist',
  'kein', 'keine', 'mit', 'nicht', 'noch', 'nur', 'oder', 'sich', 'sind',
  'und', 'weil', 'wenn', 'werden', 'wir', 'wird', 'zum', 'zur',
]);
const MIN_GERMAN_WORDS = 2;

const allowlist = readFileSync(ALLOWLIST_FILE, 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'));

const paths = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);

const problems = [];

for (const path of paths) {
  if (/[^\x20-\x7e]/.test(path)) {
    problems.push(`${path}: path is not printable ASCII`);
  }
  if (EXEMPT.has(path)) continue;

  let buffer;
  try {
    buffer = readFileSync(path);
  } catch {
    continue; // deleted in the working tree
  }
  if (buffer.subarray(0, 8000).includes(0)) continue; // binary

  buffer.toString('utf8').split('\n').forEach((raw, index) => {
    let line = raw;
    for (const allowed of allowlist) line = line.split(allowed).join('');

    const where = `${path}:${index + 1}`;
    if (UMLAUT.test(line)) {
      problems.push(`${where}: umlaut or sharp s: ${raw.trim()}`);
      return;
    }
    const found = new Set(
      (line.match(/\b[A-Za-z]+\b/g) ?? []).filter((word) => {
        const lower = word.toLowerCase();
        const isLowerOrCapitalized = word === lower || word === lower[0].toUpperCase() + lower.slice(1);
        return isLowerOrCapitalized && GERMAN_WORDS.has(lower);
      }).map((word) => word.toLowerCase()),
    );
    if (found.size >= MIN_GERMAN_WORDS) {
      problems.push(`${where}: German words (${[...found].join(', ')}): ${raw.trim()}`);
    }
  });
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} problem(s). Write in English and use ASCII paths (ADR 1).`);
  console.error(`Proper names go in ${ALLOWLIST_FILE}.`);
  process.exit(1);
}
console.log(`Checked ${paths.length} tracked files: English text, ASCII paths.`);
