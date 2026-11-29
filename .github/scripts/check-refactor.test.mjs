// Run: npm test

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { headerOf, isProtected, isRefactor } from './check-refactor.mjs';

test('recognizes refactor headers', () => {
  assert.equal(isRefactor('refactor: extract loader'), true);
  assert.equal(isRefactor('refactor(evals): extract loader'), true);
  assert.equal(isRefactor('refactor(schemas)!: split file'), true);
  assert.equal(isRefactor('feat: add loader'), false);
  assert.equal(isRefactor('Revert "refactor: extract loader"'), false);
  assert.equal(isRefactor('refactoring: extract loader'), false);
});

test('protects expectations and schemas', () => {
  assert.equal(isProtected('schemas/backlog.json'), true);
  assert.equal(isProtected('evals/expected/output.txt'), true);
  assert.equal(isProtected('evals/gilded-rose/expected/output.txt'), true);
  assert.equal(isProtected('evals/a/b/expected/c/d.txt'), true);
});

test('leaves other paths alone', () => {
  assert.equal(isProtected('evals/gilded-rose/run.sh'), false);
  assert.equal(isProtected('evals/gilded-rose/expected-notes.md'), false);
  assert.equal(isProtected('skills/expected/SKILL.md'), false);
  assert.equal(isProtected('docs/schemas/notes.md'), false);
});

test('reads the header past git comments', () => {
  assert.equal(headerOf('# Please enter a message\n\nrefactor: x\n\nbody'), 'refactor: x');
});
