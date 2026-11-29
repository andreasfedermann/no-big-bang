// Run: npm test

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'vitest';
import { problems, run, sectionOf } from './check-pr-body.mjs';

const filled = [
  '## Theory',
  '',
  'The runner now repeats one configuration.',
  '',
  '## Prediction',
  '',
  'Mutation score stays at 77.',
].join('\n');

test('accepts a body with both sections written', () => {
  assert.deepEqual(problems(filled), []);
});

test('rejects an empty body', () => {
  assert.deepEqual(problems(''), ['missing section: ## Theory', 'missing section: ## Prediction']);
});

test('rejects a section that only holds the template comment', () => {
  const body = filled.replace(
    'The runner now repeats one configuration.',
    '<!-- In your own words, without looking at the diff. -->',
  );
  assert.deepEqual(problems(body), ['empty section: ## Theory']);
});

test('rejects a section with only whitespace before the next heading', () => {
  const body = '## Theory\n\n  \n\n## Prediction\n\nNo measurement in this change.';
  assert.deepEqual(problems(body), ['empty section: ## Theory']);
});

test('accepts multi-line template comments followed by text', () => {
  const body = '## Theory\n<!--\nline one\nline two\n-->\nWritten.\n## Prediction\nNone.';
  assert.deepEqual(problems(body), []);
});

test('a result line alone is not a prediction', () => {
  const body = filled.replace('Mutation score stays at 77.', '<!-- hint -->\n\nResult: 100');
  assert.deepEqual(problems(body), ['empty section: ## Prediction']);
  const blank = filled.replace('Mutation score stays at 77.', 'Result:');
  assert.deepEqual(problems(blank), ['empty section: ## Prediction']);
});

test('accepts a prediction together with its result', () => {
  const body = filled.replace('Mutation score stays at 77.', 'Below 95.\n\nResult: 100.');
  assert.deepEqual(problems(body), []);
  const inline = filled.replace('Mutation score stays at 77.', 'I expect Result: below 95.');
  assert.deepEqual(problems(inline), []);
});

test('the unchanged pull request template fails', () => {
  const template = readFileSync(new URL('../pull_request_template.md', import.meta.url), 'utf8');
  assert.deepEqual(problems(template), [
    'empty section: ## Theory',
    'empty section: ## Prediction',
  ]);
});

test('ends a section at the next level-two heading only', () => {
  assert.equal(
    sectionOf('## Theory\n### Detail\ntext\n## Prediction\nx', 'Theory'),
    '### Detail\ntext',
  );
  assert.equal(sectionOf('## Theory\nlast section', 'Theory'), 'last section');
});

test('matches the heading exactly, on its own line', () => {
  assert.equal(sectionOf('## Theory  \ntext', 'Theory'), 'text');
  assert.equal(sectionOf('## Theory\r\ntext\r\n', 'Theory'), 'text');
  assert.equal(sectionOf('## theory\ntext', 'Theory'), undefined);
  assert.equal(sectionOf('### Theory\ntext', 'Theory'), undefined);
  assert.equal(sectionOf('## Theory of change\ntext', 'Theory'), undefined);
  assert.equal(sectionOf('See ## Theory\ntext', 'Theory'), undefined);
});

test('rejects a heading directly followed by the next one', () => {
  assert.deepEqual(problems('## Theory\n## Prediction\nNone.'), ['empty section: ## Theory']);
});

test('rejects comments separated by blank lines', () => {
  const body = '## Theory\n<!-- a -->\n\n<!-- b -->\n## Prediction\nNone.';
  assert.deepEqual(problems(body), ['empty section: ## Theory']);
});

test('run returns 0 and logs nothing for a complete body', () => {
  const logged = [];
  assert.equal(
    run(filled, (line) => logged.push(line)),
    0,
  );
  assert.deepEqual(logged, []);
});

test('run returns 1 and names the problem, the rule and the remedy', () => {
  const logged = [];
  assert.equal(
    run('## Prediction\nNone.', (line) => logged.push(line)),
    1,
  );
  assert.deepEqual(logged, [
    'missing section: ## Theory',
    '\nThe maintainer explains every change before it merges (ADR 13).',
    'Write both sections in your own words. Agents only insert them verbatim.',
  ]);
});

test('run joins several problems into one message', () => {
  const logged = [];
  run('', (line) => logged.push(line));
  assert.equal(logged[0], 'missing section: ## Theory\nmissing section: ## Prediction');
});
