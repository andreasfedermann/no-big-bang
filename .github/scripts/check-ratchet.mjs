// Fails if a branch lowers the mutation score baseline (ADR 10).
// Run: node .github/scripts/check-ratchet.mjs <base-ref>
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const BASELINE = '.github/mutation-baseline.json';

export function scoreOf(json) {
  const { score } = JSON.parse(json);
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    throw new Error(`${BASELINE}: score must be a number from 0 to 100, got ${score}`);
  }
  return score;
}

export function compare(base, head) {
  return head < base ? [`mutation baseline lowered from ${base} to ${head}`] : [];
}

// The branch that introduces the baseline has nothing to compare with.
function baseScore(ref) {
  const spec = `${ref}:${BASELINE}`;
  execFileSync('git', ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], {
    stdio: 'ignore',
  });
  try {
    execFileSync('git', ['cat-file', '-e', spec], { stdio: 'ignore' });
  } catch {
    console.log(`${spec} does not exist; comparing with 0`);
    return 0;
  }
  return scoreOf(execFileSync('git', ['show', spec], { encoding: 'utf8' }));
}

function main(argv) {
  if (!argv[0]) {
    console.error('Usage: check-ratchet.mjs <base-ref>');
    process.exit(2);
  }
  const base = baseScore(argv[0]);
  const head = scoreOf(readFileSync(BASELINE, 'utf8'));
  const problems = compare(base, head);
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    console.error('\nRaise the baseline or add tests; never lower it (ADR 10).');
    process.exit(1);
  }
}

// Stryker disable next-line all: entry-point guard; a mutant would run main() inside the test process.
if (import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
