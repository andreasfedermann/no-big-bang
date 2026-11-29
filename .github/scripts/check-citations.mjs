// Fails on paragraphs in skills that do not end with a citation (ADR 5).
//
// A paragraph is a run of non-blank lines. A list without blank lines is one
// paragraph, so its last item carries the citation. Exempt: YAML front
// matter, fenced code, tables, headings, HTML comments and references.md.
// A citation is a closing parenthesis with an author and a year, e.g.
// "(Feathers 2004, ch. 13)" or "(Beck 2023; Fowler 2018)", or "(own decision)".
//
// Usage: node .github/scripts/check-citations.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';

const CITATION = /\((?:[^()]*[A-Za-z][^()]*\b(?:19|20)\d{2}[a-z]?\b[^()]*|own decision)\)$/;

// Returns [{ line, text }] for each paragraph without a closing citation.
export function findUncited(markdown) {
  const lines = markdown.split('\n');
  const uncited = [];
  let paragraph = [];
  let start = 0;
  let fence = null;
  let inComment = false;

  const flush = () => {
    const text = paragraph.join(' ').trim();
    if (text && !CITATION.test(text)) uncited.push({ line: start + 1, text });
    paragraph = [];
  };

  let i = 0;
  if (lines[0]?.trim() === '---') {
    const end = lines.indexOf('---', 1);
    if (end > 0) i = end + 1;
  }

  for (; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (fence) {
      if (trimmed.startsWith(fence)) fence = null;
      continue;
    }
    if (inComment) {
      if (trimmed.includes('-->')) inComment = false;
      continue;
    }
    const fenceOpen = trimmed.match(/^(`{3,}|~{3,})/);
    if (fenceOpen) {
      flush();
      fence = fenceOpen[1];
      continue;
    }
    if (trimmed.startsWith('<!--')) {
      flush();
      inComment = !trimmed.includes('-->');
      continue;
    }
    if (trimmed === '' || /^#{1,6}(\s|$)/.test(trimmed) || trimmed.startsWith('|')) {
      flush();
      continue;
    }
    if (paragraph.length === 0) start = i;
    paragraph.push(trimmed);
  }
  flush();
  return uncited;
}

// references.md holds the full entries, not statements.
export const isChecked = (path) => basename(path) !== 'references.md';

function main() {
  const paths = execFileSync('git', ['ls-files', '-z', '--', 'skills/*.md'], { encoding: 'utf8' })
    .split('\0')
    .filter((path) => path && isChecked(path));

  const problems = paths.flatMap((path) =>
    findUncited(readFileSync(path, 'utf8')).map(
      ({ line, text }) => `${path}:${line}: no citation at paragraph end: ${text.slice(0, 70)}`,
    ),
  );

  if (problems.length > 0) {
    console.error(problems.join('\n'));
    console.error(`\n${problems.length} paragraph(s) without citation (ADR 5).`);
    console.error('End each paragraph with e.g. (Feathers 2004, ch. 13) or (own decision).');
    process.exit(1);
  }
  console.log(`Checked ${paths.length} skill file(s): every paragraph ends with a citation.`);
}

// Stryker disable next-line all: entry-point guard; a mutant would run main() inside the test process.
if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
