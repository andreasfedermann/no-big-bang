// Run: node --test .github/scripts/

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findUncited, isChecked } from './check-citations.mjs';

const lines = (markdown) => findUncited(markdown).map((p) => p.line);

test('accepts cited paragraphs', () => {
  assert.deepEqual(lines('Never fix a bug while characterizing.\n(Feathers 2004, ch. 13)\n'), []);
  assert.deepEqual(lines('Timebox the loop. (own decision)\n'), []);
  assert.deepEqual(lines('Split commits. (Beck 2023; Fowler 2018, p. 45)\n'), []);
  assert.deepEqual(lines('Short skills work better. (ETH Zurich, via InfoQ 2026)\n'), []);
});

test('flags paragraphs without citation', () => {
  assert.deepEqual(lines('First rule. (own decision)\n\nSecond rule.\n'), [3]);
  assert.deepEqual(lines('Ends with a reference. (see ADR 5)\n'), [1]);
  assert.deepEqual(lines('Only a year. (2004)\n'), [1]);
  assert.deepEqual(lines('Citation mid-paragraph (Beck 2023) but not at the end.\n'), [1]);
  assert.deepEqual(lines('Period after citation. (Beck 2023).\n'), [1]);
});

test('treats a list as one paragraph', () => {
  assert.deepEqual(lines('- one\n- two (own decision)\n'), []);
  assert.deepEqual(lines('- one (own decision)\n- two\n'), [1]);
});

test('exempts front matter, code, tables, headings and comments', () => {
  const md = [
    '---',
    'name: phase-4',
    'description: Builds a safety net.',
    '---',
    '# Heading',
    '',
    '```sh',
    'npm test',
    '',
    'still code',
    '```',
    '',
    '| a | b |',
    '| - | - |',
    '',
    '<!-- note',
    'more note -->',
    '',
    'Body. (own decision)',
  ].join('\n');
  assert.deepEqual(lines(md), []);
});

test('flags text right after a code fence closes', () => {
  assert.deepEqual(lines('```\ncode\n```\nUncited text.\n'), [4]);
});

test('skips references.md only', () => {
  assert.equal(isChecked('skills/references.md'), false);
  assert.equal(isChecked('skills/phase-4/references.md'), false);
  assert.equal(isChecked('skills/phase-4/SKILL.md'), true);
});
