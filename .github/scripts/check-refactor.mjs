// Fails if a refactor commit changes eval expectations or schemas (ADR 2).
//
// Protected: any path below an `expected/` folder under `evals/`, and
// everything below `schemas/`. Renames count as delete plus add, so moving a
// file out of a protected folder is caught too.
//
// Usage:
//   node .github/scripts/check-refactor.mjs --message-file <file>
//     commit-msg hook: checks the staged paths if the message is a refactor.
//   node .github/scripts/check-refactor.mjs --range <base> <head> [--title <t>]
//     CI: checks every refactor commit in base..head, and the whole range
//     if the pull request title is a refactor (squash merge).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const isRefactor = (header) => /^refactor(\([^)]*\))?!?: /.test(header);

export const isProtected = (path) =>
  /^schemas\//.test(path) || /^evals\/(?:.+\/)?expected\//.test(path);

export const headerOf = (message) =>
  message.split('\n').find((line) => line.trim() && !line.startsWith('#')) ?? '';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const paths = (output) => output.split('\0').filter(Boolean);

function violations(label, changed) {
  return changed.filter(isProtected).map((path) => `${label}: ${path}`);
}

function checkMessageFile(file) {
  const header = headerOf(readFileSync(file, 'utf8'));
  if (!isRefactor(header)) return [];
  const staged = paths(git('diff', '--cached', '--name-only', '--no-renames', '-z'));
  return violations('staged refactor commit', staged);
}

function checkRange(base, head, title) {
  const problems = [];
  const commits = git('rev-list', '--no-merges', `${base}..${head}`).split('\n').filter(Boolean);
  for (const sha of commits) {
    const header = git('log', '-1', '--format=%s', sha).trim();
    if (!isRefactor(header)) continue;
    const changed = paths(
      git('diff-tree', '--no-commit-id', '--name-only', '--no-renames', '-r', '-z', sha),
    );
    problems.push(...violations(`${sha.slice(0, 7)} "${header}"`, changed));
  }
  if (title && isRefactor(title)) {
    const changed = paths(git('diff', '--name-only', '--no-renames', '-z', `${base}...${head}`));
    problems.push(...violations(`pull request "${title}"`, changed));
  }
  return problems;
}

function main(argv) {
  let problems;
  if (argv[0] === '--message-file' && argv[1]) {
    problems = checkMessageFile(argv[1]);
  } else if (argv[0] === '--range' && argv[1] && argv[2]) {
    const titleAt = argv.indexOf('--title');
    problems = checkRange(argv[1], argv[2], titleAt > 0 ? argv[titleAt + 1] : '');
  } else {
    console.error(
      'Usage: check-refactor.mjs --message-file <file> | --range <base> <head> [--title <t>]',
    );
    process.exit(2);
  }
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    console.error('\nA refactor must not change eval expectations or schemas (ADR 2).');
    console.error(
      'Split the change: refactor in one commit, the behavior change in a feat or fix commit.',
    );
    process.exit(1);
  }
}

// Stryker disable next-line all: entry-point guard; a mutant would run main() inside the test process.
if (import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
