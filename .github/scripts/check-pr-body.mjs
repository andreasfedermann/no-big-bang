// Fails if a pull request body lacks the maintainer's own explanation (ADR 13).
//
// Required: a `## Theory` and a `## Prediction` section, each with text
// beyond HTML comments and the `Result:` line. The template's hints are HTML comments, so an
// unchanged template fails. Whether the text is right is up to the review:
// this check only sees that something was written.
//
// Usage:
//   PR_BODY="$(...)" node .github/scripts/check-pr-body.mjs
import { pathToFileURL } from 'node:url';

export const REQUIRED = ['Theory', 'Prediction'];

// Returns the text under `## <name>` up to the next level-two heading,
// trimmed, or undefined if the heading is missing.
export function sectionOf(body, name) {
  const lines = body.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trimEnd() === `## ${name}`);
  if (start < 0) return undefined;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^## /.test(line));
  return (end < 0 ? rest : rest.slice(0, end)).join('\n').trim();
}

// A `Result:` line records the measured outcome (ADR 15). It is not part
// of what the maintainer wrote, so it does not fill a section.
// Stryker disable next-line Regex: without ^ only text that stays non-empty gets shorter.
const RESULT_LINE = /^Result:.*/gm;

const written = (text) =>
  text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(RESULT_LINE, '')
    .trim();

export function problems(body) {
  return REQUIRED.flatMap((name) => {
    const section = sectionOf(body, name);
    if (section === undefined) return [`missing section: ## ${name}`];
    if (written(section) === '') return [`empty section: ## ${name}`];
    return [];
  });
}

// Prints the problems through `log` and returns the exit code.
export function run(body, log) {
  const found = problems(body);
  if (found.length === 0) return 0;
  log(found.join('\n'));
  log('\nThe maintainer explains every change before it merges (ADR 13).');
  log('Write both sections in your own words. Agents only insert them verbatim.');
  return 1;
}

// Stryker disable all: entry point; a mutant would run the check inside the test process.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = run(process.env.PR_BODY ?? '', console.error);
}
// Stryker restore all
