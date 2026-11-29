// Run: npm test

import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'vitest';
import { FAKE_AGENT, harnesses } from './harnesses.mjs';

const { claude, codex, fake } = harnesses;

let dir;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'harnesses-'));
});
afterEach(() => rm(dir, { recursive: true, force: true }));

test('claude authenticates with the subscription token in an isolated config dir', () => {
  assert.deepEqual(claude.auth({ CLAUDE_CODE_OAUTH_TOKEN: 'tok', ANTHROPIC_API_KEY: 'k' }, '/h'), {
    env: { CLAUDE_CODE_OAUTH_TOKEN: 'tok', CLAUDE_CONFIG_DIR: '/h/.claude' },
    links: [],
  });
  assert.throws(() => claude.auth({}, '/h'), /CLAUDE_CODE_OAUTH_TOKEN is not set.*setup-token/);
});

test('claude runs headless without user settings or MCP servers', () => {
  assert.deepEqual(claude.command({ prompt: 'do it', model: 'sonnet', workspace: '/w' }), {
    cmd: 'claude',
    args: [
      '-p',
      'do it',
      '--model',
      'sonnet',
      '--output-format',
      'json',
      '--no-session-persistence',
      '--strict-mcp-config',
      '--setting-sources',
      'project',
      '--settings',
      '{"sandbox":{"enabled":true,"autoAllowBashIfSandboxed":true}}',
      '--permission-mode',
      'bypassPermissions',
    ],
  });
  assert.equal(claude.skillsDir, '.claude/skills');
  assert.deepEqual(claude.versionCommand, { cmd: 'claude', args: ['--version'] });
});

const claudeOutput = {
  type: 'result',
  is_error: false,
  result: 'Pinned the floor bug.',
  num_turns: 12,
  usage: {
    input_tokens: 10,
    cache_creation_input_tokens: 200,
    cache_read_input_tokens: 3000,
    output_tokens: 40,
  },
  modelUsage: { 'claude-sonnet-5-5': {}, 'claude-haiku-5-5': {} },
};

test('claude output becomes answer, models and total input tokens', () => {
  assert.deepEqual(claude.parse(JSON.stringify(claudeOutput)), {
    finalAnswer: 'Pinned the floor bug.',
    reportedModels: ['claude-sonnet-5-5', 'claude-haiku-5-5'],
    usage: { inputTokens: 3210, cachedInputTokens: 3000, outputTokens: 40, turns: 12 },
  });
  const noModels = { ...claudeOutput, modelUsage: undefined };
  assert.deepEqual(claude.parse(JSON.stringify(noModels)).reportedModels, []);
});

test('claude fails loudly on an error result', () => {
  const error = { ...claudeOutput, is_error: true, result: 'Invalid token' };
  assert.throws(
    () => claude.parse(JSON.stringify(error)),
    /claude reported an error: Invalid token/,
  );
});

test('codex links the login into an isolated CODEX_HOME', async () => {
  await writeFile(join(dir, 'auth.json'), '{}');
  assert.deepEqual(codex.auth({ CODEX_HOME: dir, HOME: '/nowhere' }, '/h'), {
    env: { CODEX_HOME: '/h/.codex' },
    links: [{ target: join(dir, 'auth.json'), path: '/h/.codex/auth.json' }],
  });
  assert.throws(
    () => codex.auth({ HOME: dir }, '/h'),
    /\.codex\/auth\.json not found.*codex login/,
  );
});

test('codex falls back to ~/.codex for the login', async () => {
  await mkdir(join(dir, '.codex'), { recursive: true });
  await writeFile(join(dir, '.codex/auth.json'), '{}');
  assert.equal(codex.auth({ HOME: dir }, '/h').links[0].target, join(dir, '.codex/auth.json'));
});

test('codex runs headless in a workspace sandbox without user config', () => {
  assert.deepEqual(codex.command({ prompt: '# Task', model: 'gpt-5.5', workspace: '/w' }), {
    cmd: 'codex',
    args: [
      'exec',
      '--json',
      '--model',
      'gpt-5.5',
      '--skip-git-repo-check',
      '--sandbox',
      'workspace-write',
      '--ephemeral',
      '--ignore-user-config',
      '--cd',
      '/w',
      '--',
      '# Task',
    ],
  });
  assert.equal(codex.skillsDir, '.agents/skills');
  assert.deepEqual(codex.versionCommand, { cmd: 'codex', args: ['--version'] });
});

const jsonl = (...events) => events.map((e) => JSON.stringify(e)).join('\n');
const turn = (input, cached, output) => ({
  type: 'turn.completed',
  usage: { input_tokens: input, cached_input_tokens: cached, output_tokens: output },
});
const message = (text) => ({ type: 'item.completed', item: { type: 'agent_message', text } });

test('codex output sums usage over turns and keeps the last message', () => {
  const out = jsonl(
    { type: 'thread.started', thread_id: 't' },
    message('first'),
    { type: 'item.completed', item: { type: 'command_execution', text: 'npm test' } },
    turn(100, 60, 7),
    message('second'),
    message('final'),
    { type: 'item.completed', item: { type: 'reasoning', text: 'thinking' } },
    { type: 'turn.completed', usage: { input_tokens: 50, output_tokens: 3 } },
  );
  assert.deepEqual(codex.parse(`${out}\n  \n`), {
    finalAnswer: 'final',
    reportedModels: null,
    usage: { inputTokens: 150, cachedInputTokens: 60, outputTokens: 10, turns: null },
  });
  assert.equal(codex.parse(jsonl(turn(1, 0, 1))).finalAnswer, null);
});

test('codex fails loudly on a failed or missing turn', () => {
  assert.throws(
    () => codex.parse(jsonl(turn(1, 0, 1), { type: 'turn.failed', error: { message: 'quota' } })),
    /codex reported an error: .*quota/,
  );
  assert.throws(() => codex.parse(jsonl({ type: 'error', message: 'auth' })), /error: .*auth/);
  assert.throws(() => codex.parse(jsonl(message('hi'))), /no completed turn/);
});

test('the fake agent needs no auth and picks its fixture by model name', () => {
  assert.deepEqual(fake.auth({}, '/h'), { env: {}, links: [] });
  assert.deepEqual(fake.command({ prompt: 'p', model: 'good', workspace: '/w' }), {
    cmd: process.execPath,
    args: [FAKE_AGENT, 'good'],
  });
  assert.deepEqual(fake.parse('{"result":"done"}'), {
    finalAnswer: 'done',
    reportedModels: null,
    usage: null,
  });
  assert.ok(FAKE_AGENT.endsWith('/evals/scripts/fake-agent.mjs'));
});
