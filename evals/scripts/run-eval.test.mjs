// Run: npm test

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  readlink,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, test } from 'vitest';
import { sha256, VARIANT_SHA256 } from './gilded-rose-variant.mjs';
import {
  checkRepo,
  execHarness,
  isolatedEnv,
  nextRun,
  parseArgs,
  ROOT,
  record,
  resolveSkillset,
  runEval,
  SCENARIOS,
  slug,
} from './run-eval.mjs';

let dir;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'run-eval-'));
});
afterEach(() => rm(dir, { recursive: true, force: true }));

test('defaults to this repository as root', () => {
  assert.equal(ROOT, fileURLToPath(new URL('../..', import.meta.url)).replace(/\/$/, ''));
  assert.ok(existsSync(join(ROOT, 'evals/scripts/run-eval.mjs')));
});

test('parses a configuration with defaults', () => {
  assert.deepEqual(parseArgs(['--harness', 'claude', '--model', 'sonnet', '--skills', 'none']), {
    harness: 'claude',
    model: 'sonnet',
    skills: 'none',
    scenario: 'gilded-rose',
    runs: 5,
    timeoutMs: 1_800_000,
    keep: false,
  });
  const full = parseArgs(
    '--harness codex --model m --skills main --runs 12 --timeout-minutes 2 --keep'.split(' '),
  );
  assert.equal(full.runs, 12);
  assert.equal(full.timeoutMs, 120_000);
  assert.equal(full.keep, true);
});

test('rejects an incomplete or invalid configuration', () => {
  const base = ['--harness', 'fake', '--model', 'good', '--skills', 'none'];
  assert.throws(
    () => parseArgs(['--model', 'm', '--skills', 'none']),
    /--harness must be one of: claude, codex, fake/,
  );
  assert.throws(
    () => parseArgs(['--harness', 'toString', '--model', 'm', '--skills', 'none']),
    /--harness/,
  );
  assert.throws(() => parseArgs(['--harness', 'fake', '--skills', 'none']), /--model is required/);
  assert.throws(() => parseArgs(['--harness', 'fake', '--model', 'm']), /--skills is required/);
  assert.throws(
    () => parseArgs([...base, '--scenario', 'trivia']),
    /--scenario must be one of: gilded-rose/,
  );
  assert.throws(() => parseArgs([...base, '--runs', '0']), /--runs must be a positive integer/);
  assert.throws(() => parseArgs([...base, '--runs', '2.5']), /--runs must be/);
  assert.throws(() => parseArgs([...base, '--runs', '5x']), /--runs must be/);
  assert.throws(() => parseArgs([...base, '--timeout-minutes=-1']), /--timeout-minutes must be/);
  assert.throws(() => parseArgs([...base, '--colour']), /Unknown option '--colour'/);
});

test('names a configuration in ASCII with model and skillset commit', () => {
  assert.equal(slug({ harness: 'claude', model: 'Sonnet' }, null), 'claude--sonnet--no-skills');
  assert.equal(
    slug({ harness: 'codex', model: 'gpt-5.5 (high)/x' }, { commit: '0123456789abcdef0123' }),
    'codex--gpt-5.5-high-x--skills-0123456789ab',
  );
});

test('numbers runs after the lines already recorded', () => {
  assert.equal(nextRun(''), 1);
  assert.equal(nextRun('{}\n'), 2);
  assert.equal(nextRun('{}\n{}\n  \n'), 3);
});

test('builds an environment without API keys or the real HOME', () => {
  const source = {
    PATH: '/bin',
    HOME: '/Users/me',
    ANTHROPIC_API_KEY: 'k',
    OPENAI_API_KEY: 'k',
    CLAUDE_CONFIG_DIR: '/Users/me/.claude',
    LANG: 'C',
    LC_ALL: 'C',
    TERM: 'dumb',
    TMPDIR: '/t',
    USER: 'me',
    SHELL: '/bin/zsh',
  };
  assert.deepEqual(isolatedEnv(source, '/h', { CODEX_HOME: '/h/.codex' }), {
    HOME: '/h',
    PATH: '/bin',
    LANG: 'C',
    LC_ALL: 'C',
    TERM: 'dumb',
    TMPDIR: '/t',
    USER: 'me',
    SHELL: '/bin/zsh',
    CODEX_HOME: '/h/.codex',
  });
  assert.deepEqual(isolatedEnv({ PATH: '/bin' }, '/h', {}), { HOME: '/h', PATH: '/bin' });
});

const node = process.execPath;
const opts = { cwd: tmpdir(), env: { PATH: process.env.PATH }, timeoutMs: 10_000 };

test('runs a harness and reports status, output and timeout', () => {
  assert.deepEqual(execHarness(node, ['-e', 'console.log("out"); console.error("err")'], opts), {
    status: 0,
    stdout: 'out\n',
    stderr: 'err\n',
    timedOut: false,
  });
  assert.equal(execHarness(node, ['-e', 'process.exit(4)'], opts).status, 4);
  const hung = execHarness(node, ['-e', 'setInterval(() => {}, 1000)'], {
    ...opts,
    timeoutMs: 300,
  });
  assert.equal(hung.timedOut, true);
  assert.equal(hung.status, null);
  const big = execHarness(node, ['-e', 'process.stdout.write("x".repeat(2 * 1024 * 1024))'], opts);
  assert.equal(big.stdout.length, 2 * 1024 * 1024);
  assert.throws(
    () => execHarness('no-such-harness-xyz', [], opts),
    /cannot run no-such-harness-xyz/,
  );
});

function gitRepo(path) {
  const git = (...args) =>
    execFileSync('git', args, { cwd: path, stdio: 'pipe' }).toString().trim();
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  return git;
}

test('extracts skills at a git ref, or none', async () => {
  assert.equal(await resolveSkillset('none', dir), null);
  const git = gitRepo(dir);
  await mkdir(join(dir, 'skills/characterize'), { recursive: true });
  await writeFile(join(dir, 'skills/characterize/SKILL.md'), '# v1');
  git('add', '.');
  git('commit', '-q', '-m', 'v1');
  git('tag', 'v1');
  await writeFile(join(dir, 'skills/characterize/SKILL.md'), '# v2');
  git('commit', '-q', '-am', 'v2');

  const skillset = await resolveSkillset('v1', dir);
  try {
    assert.equal(skillset.ref, 'v1');
    assert.equal(skillset.commit, git('rev-parse', 'v1'));
    assert.equal(await readFile(join(skillset.dir, 'characterize/SKILL.md'), 'utf8'), '# v1');
    assert.equal(skillset.dir, join(skillset.cleanup, 'skills'));
  } finally {
    await rm(skillset.cleanup, { recursive: true, force: true });
  }
});

test('fails loudly on an unknown ref or a ref without skills', async () => {
  const git = gitRepo(dir);
  await mkdir(join(dir, 'skills/notes'), { recursive: true });
  await writeFile(join(dir, 'skills/notes/README.md'), 'no skill here');
  git('add', '.');
  git('commit', '-q', '-m', 'notes');
  const before = await readdir(tmpdir());
  await assert.rejects(resolveSkillset('main', dir), /no skills\/\*\/SKILL\.md at main/);
  await assert.rejects(resolveSkillset('nope', dir), /rev-parse.*\n.*Needed a single revision/s);
  await writeFile(join(dir, 'other.txt'), 'x');
  await rm(join(dir, 'skills'), { recursive: true });
  git('add', '-A');
  git('commit', '-q', '-m', 'drop skills');
  await assert.rejects(resolveSkillset('main', dir), /git archive/);
  const leaked = (await readdir(tmpdir())).filter((n) => n.startsWith('eval-skills-'));
  assert.deepEqual(
    leaked,
    before.filter((n) => n.startsWith('eval-skills-')),
  );
});

test('records one run with configuration, skillset, usage and score', () => {
  const config = { scenario: 'gilded-rose', harness: 'claude', model: 'sonnet' };
  const line = record({
    config,
    skillset: { ref: 'main', commit: 'abc', dir: '/x', cleanup: '/y' },
    harnessVersion: '2.1.332 (Claude Code)',
    run: 3,
    startedAt: Date.UTC(2026, 10, 29, 12),
    durationMs: 5000,
    outcome: {
      timedOut: false,
      parsed: { finalAnswer: 'x', reportedModels: ['m'], usage: { outputTokens: 1 } },
      score: { mutationScore: 80 },
    },
  });
  assert.deepEqual(line, {
    scenario: 'gilded-rose',
    harness: 'claude',
    harnessVersion: '2.1.332 (Claude Code)',
    model: 'sonnet',
    reportedModels: ['m'],
    skillset: { ref: 'main', commit: 'abc' },
    run: 3,
    startedAt: '2026-11-29T12:00:00.000Z',
    durationMs: 5000,
    timedOut: false,
    usage: { outputTokens: 1 },
    score: { mutationScore: 80 },
  });
  const timedOut = {
    timedOut: true,
    parsed: { finalAnswer: null, reportedModels: null, usage: null },
    score: {},
  };
  const bare = record({ config, run: 1, startedAt: 0, durationMs: 0, outcome: timedOut });
  assert.equal(bare.skillset, null);
  assert.equal(bare.timedOut, true);
});

// A scenario repo just big enough for the fake agent.
async function scenarioRepo(repo = join(dir, 'repo')) {
  await mkdir(join(repo, 'test'), { recursive: true });
  await mkdir(join(repo, 'src'));
  await mkdir(join(repo, 'node_modules/.bin'), { recursive: true });
  await symlink('../vitest/vitest.mjs', join(repo, 'node_modules/.bin/vitest'));
  await writeFile(join(repo, 'TASK.md'), '# Task');
  await writeFile(join(repo, 'src/stockroom.js'), 'if (freshness >= (x)) {}');
  return repo;
}

function setup(repo, overrides = {}) {
  let now = 1_000;
  const scored = [];
  return {
    scored,
    deps: {
      root: dir,
      repo,
      results: join(dir, 'results'),
      transcripts: join(dir, 'transcripts'),
      sourceEnv: { PATH: process.env.PATH, HOME: '/Users/me', ANTHROPIC_API_KEY: 'k' },
      score: async (workspace) => {
        const test = existsSync(join(workspace, 'test/stockroom.test.js'));
        const src = await readFile(join(workspace, 'src/stockroom.js'), 'utf8');
        const bin = await readlink(join(workspace, 'node_modules/.bin/vitest'));
        scored.push({ workspace, test, src, bin });
        return { mutationScore: 100 };
      },
      clock: () => {
        now += 250;
        return now;
      },
      log: () => {},
      expected: {
        'src/stockroom.js': sha256('if (freshness >= (x)) {}'),
        'TASK.md': sha256('# Task'),
      },
      ...overrides,
    },
  };
}

const config = (model, extra = {}) => ({
  harness: 'fake',
  model,
  skills: 'none',
  scenario: 'gilded-rose',
  runs: 2,
  timeoutMs: 10_000,
  keep: false,
  ...extra,
});

test('runs a configuration, scores each workspace and appends numbered lines', async () => {
  const { deps, scored } = setup(await scenarioRepo());
  const { file, records } = await runEval(config('good'), deps);
  assert.equal(file, join(dir, 'results/gilded-rose/fake--good--no-skills.jsonl'));
  assert.deepEqual(
    records.map((r) => [r.run, r.harnessVersion, r.durationMs, r.timedOut, r.score]),
    [
      [1, 'fake-agent 1', 250, false, { mutationScore: 100 }],
      [2, 'fake-agent 1', 250, false, { mutationScore: 100 }],
    ],
  );
  await runEval(config('good', { runs: 1 }), deps);
  const lines = (await readFile(file, 'utf8')).trim().split('\n').map(JSON.parse);
  assert.deepEqual(
    lines.map((l) => l.run),
    [1, 2, 3],
  );
  assert.equal(scored.length, 3);
  assert.equal(
    scored.every((s) => s.test),
    true,
  );
  assert.equal(
    scored.every((s) => !existsSync(s.workspace)),
    true,
    'workspaces are removed',
  );
});

test('isolates the agent from your HOME and your API keys', async () => {
  const { deps, scored } = setup(await scenarioRepo());
  await runEval(config('good', { runs: 1 }), deps);
  const run = join(dir, 'transcripts/gilded-rose/fake--good--no-skills/run-1');
  const seen = JSON.parse(await readFile(`${run}.answer.md`, 'utf8'));
  assert.notEqual(seen.home, '/Users/me');
  assert.match(seen.home, /eval-run-.*\/home$/);
  assert.deepEqual(seen.apiKeys, []);
  assert.deepEqual(seen.skills, []);
  assert.equal(seen.stdin, '');
  assert.match(await readFile(`${run}.stdout`, 'utf8'), /"result"/);
  assert.equal(await readFile(`${run}.stderr`, 'utf8'), '');
  assert.equal(scored[0].bin, '../vitest/vitest.mjs', 'symlinks in the workspace stay relative');
});

test('installs the skillset where the harness looks for skills', async () => {
  const repo = await scenarioRepo();
  const git = gitRepo(dir);
  await mkdir(join(dir, 'skills/characterize'), { recursive: true });
  await writeFile(join(dir, 'skills/characterize/SKILL.md'), '# skill');
  git('add', 'skills');
  git('commit', '-q', '-m', 'skill');
  const { deps } = setup(repo);
  const extracted = async () =>
    (await readdir(tmpdir())).filter((n) => n.startsWith('eval-skills-')).sort();
  const before = await extracted();
  const { file, records } = await runEval(config('good', { runs: 1, skills: 'main' }), deps);
  assert.deepEqual(await extracted(), before, 'the extracted skillset is removed');
  const commit = git('rev-parse', 'HEAD');
  assert.ok(file.endsWith(`fake--good--skills-${commit.slice(0, 12)}.jsonl`));
  assert.deepEqual(records[0].skillset, { ref: 'main', commit });
  const name = `fake--good--skills-${commit.slice(0, 12)}`;
  const answer = join(dir, `transcripts/gilded-rose/${name}/run-1.answer.md`);
  assert.deepEqual(JSON.parse(await readFile(answer, 'utf8')).skills, ['characterize']);
});

test('scores what the agent left, including changes to src', async () => {
  const { deps, scored } = setup(await scenarioRepo());
  await runEval(config('silent-fix', { runs: 1 }), deps);
  assert.equal(scored[0].src, 'if (freshness > (x)) {}');
});

test('records a timeout as a run and scores what is there', async () => {
  const { deps } = setup(await scenarioRepo(), {
    score: async () => ({ mutationScore: 0 }),
  });
  const { records } = await runEval(config('hang', { runs: 1, timeoutMs: 300 }), deps);
  assert.equal(records[0].timedOut, true);
  assert.equal(records[0].usage, null);
  assert.deepEqual(records[0].score, { mutationScore: 0 });
  const answer = join(dir, 'transcripts/gilded-rose/fake--hang--no-skills/run-1.answer.md');
  assert.equal(await readFile(answer, 'utf8'), '');
});

test('a failing agent stops the runner, records nothing and keeps the workspace', async () => {
  const { deps, scored } = setup(await scenarioRepo());
  const error = await runEval(config('fail'), deps).catch((e) => e);
  assert.match(error.message, /fake exited with status 3/);
  const kept = error.message.match(/workspace kept at (\S+);/)[1];
  assert.ok(existsSync(join(kept, 'workspace/TASK.md')));
  await rm(kept, { recursive: true, force: true });
  const run = join(dir, 'transcripts/gilded-rose/fake--fail--no-skills/run-1');
  assert.equal(await readFile(`${run}.stderr`, 'utf8'), 'fake agent failed\n');
  assert.equal(scored.length, 0);
  assert.equal(existsSync(join(dir, 'results/gilded-rose/fake--fail--no-skills.jsonl')), false);
});

test('keeps the workspace when asked', async () => {
  const { deps, scored } = setup(await scenarioRepo());
  await runEval(config('good', { runs: 1, keep: true }), deps);
  assert.ok(existsSync(join(scored[0].workspace, 'test/stockroom.test.js')));
  await rm(join(scored[0].workspace, '..'), { recursive: true, force: true });
});

test('fails loudly when the scenario repo is not fetched and installed', async () => {
  const repo = await scenarioRepo();
  await rm(join(repo, 'node_modules'), { recursive: true });
  const { deps } = setup(repo);
  await assert.rejects(
    runEval(config('good'), deps),
    /repo is not ready: run `npm run fetch:gilded-rose`, then `npm ci` in it/,
  );
});

test('fails loudly when the scenario repo is out of date', async () => {
  const repo = await scenarioRepo();
  const { deps } = setup(repo);
  await writeFile(join(repo, 'src/stockroom.js'), 'if (freshness > (x)) {}');
  await assert.rejects(
    runEval(config('good'), deps),
    /repo is out of date \(src\/stockroom\.js is missing or differs\): delete it, run `npm run fetch:gilded-rose`, then `npm ci` in it/,
  );
  await rm(join(repo, 'TASK.md'));
  await assert.rejects(
    checkRepo(repo, { 'TASK.md': sha256('# Task') }, 'npm run fetch:x'),
    /out of date \(TASK\.md is missing or differs\): delete it, run `npm run fetch:x`/,
  );
  await checkRepo(repo, {}, 'npm run fetch:x');
});

test('expects the gilded rose variant and the current task', async () => {
  const template = new URL('../scenarios/gilded-rose/TASK.md', import.meta.url);
  assert.deepEqual(await SCENARIOS['gilded-rose'].expected(), {
    'src/stockroom.js': VARIANT_SHA256,
    'TASK.md': sha256(await readFile(template, 'utf8')),
  });
});

// Stand-ins for the real CLIs on PATH. They answer --version and print what
// they received in their harness's output format.
const FAKE_CLAUDE = `
const args = process.argv.slice(2);
if (args[0] === '--version') { console.log('9.9.9 (Claude Code)'); process.exit(0); }
const usage = { input_tokens: 1, cache_creation_input_tokens: 2, cache_read_input_tokens: 3, output_tokens: 4 };
const seen = { prompt: args[1], env: process.env };
console.log(JSON.stringify({ is_error: false, result: JSON.stringify(seen), num_turns: 2, usage,
  modelUsage: { 'claude-x': {} } }));`;

const FAKE_CODEX = `
const fs = require('node:fs');
const args = process.argv.slice(2);
if (args[0] === '--version') { console.log('codex-cli 9.9.9'); process.exit(0); }
const auth = process.env.CODEX_HOME + '/auth.json';
const seen = { prompt: args.at(-1), args, env: process.env,
  linked: fs.lstatSync(auth).isSymbolicLink(), login: fs.readFileSync(auth, 'utf8') };
const item = { type: 'agent_message', text: JSON.stringify(seen) };
console.log(JSON.stringify({ type: 'item.completed', item }));
const usage = { input_tokens: 5, cached_input_tokens: 1, output_tokens: 2 };
console.log(JSON.stringify({ type: 'turn.completed', usage }));`;

async function fakeBin(name, body) {
  const bin = join(dir, 'bin');
  await mkdir(bin, { recursive: true });
  await writeFile(join(bin, name), `#!${process.execPath}\n${body}\n`, { mode: 0o755 });
  return `${bin}:${process.env.PATH}`;
}

const answerOf = async (name) =>
  JSON.parse(await readFile(join(dir, `transcripts/gilded-rose/${name}/run-1.answer.md`), 'utf8'));

test('drives Claude Code with the task, your token and an isolated config dir', async () => {
  const PATH = await fakeBin('claude', FAKE_CLAUDE);
  const sourceEnv = {
    PATH,
    HOME: '/Users/me',
    CLAUDE_CODE_OAUTH_TOKEN: 'tok',
    ANTHROPIC_API_KEY: 'k',
  };
  const { deps } = setup(await scenarioRepo(), { sourceEnv });
  const { records } = await runEval(config('sonnet', { harness: 'claude', runs: 1 }), deps);
  assert.equal(records[0].harnessVersion, '9.9.9 (Claude Code)');
  assert.deepEqual(records[0].reportedModels, ['claude-x']);
  assert.deepEqual(records[0].usage, {
    inputTokens: 6,
    cachedInputTokens: 3,
    outputTokens: 4,
    turns: 2,
  });
  const seen = await answerOf('claude--sonnet--no-skills');
  assert.equal(seen.prompt, '# Task');
  assert.equal(seen.env.CLAUDE_CODE_OAUTH_TOKEN, 'tok');
  assert.equal(seen.env.CLAUDE_CONFIG_DIR, `${seen.env.HOME}/.claude`);
  assert.equal(seen.env.ANTHROPIC_API_KEY, undefined);
});

test('drives Codex with the task and a linked login', async () => {
  const PATH = await fakeBin('codex', FAKE_CODEX);
  const login = join(dir, 'codex-login');
  await mkdir(login);
  await writeFile(join(login, 'auth.json'), '{"token":"t"}');
  const sourceEnv = { PATH, HOME: '/Users/me', CODEX_HOME: login, OPENAI_API_KEY: 'k' };
  const { deps } = setup(await scenarioRepo(), { sourceEnv });
  const { records } = await runEval(config('gpt-5.5', { harness: 'codex', runs: 1 }), deps);
  assert.equal(records[0].harnessVersion, 'codex-cli 9.9.9');
  assert.deepEqual(records[0].usage, {
    inputTokens: 5,
    cachedInputTokens: 1,
    outputTokens: 2,
    turns: null,
  });
  const seen = await answerOf('codex--gpt-5.5--no-skills');
  assert.equal(seen.prompt, '# Task');
  assert.equal(seen.linked, true);
  assert.equal(seen.login, '{"token":"t"}');
  assert.equal(seen.env.CODEX_HOME, `${seen.env.HOME}/.codex`);
  assert.equal(seen.env.OPENAI_API_KEY, undefined);
  assert.match(seen.args[seen.args.indexOf('--cd') + 1], /eval-run-.*\/workspace$/);
});

test('fails loudly before copying when auth is missing', async () => {
  const PATH = await fakeBin('claude', FAKE_CLAUDE);
  const { deps } = setup(await scenarioRepo(), { sourceEnv: { PATH } });
  const error = await runEval(config('sonnet', { harness: 'claude' }), deps).catch((e) => e);
  assert.match(error.message, /CLAUDE_CODE_OAUTH_TOKEN is not set/);
  const kept = error.message.match(/workspace kept at (\S+);/)[1];
  assert.equal(existsSync(join(kept, 'workspace')), false);
  await rm(kept, { recursive: true, force: true });
});

test('uses the repository layout by default and logs each run', async () => {
  const lines = [];
  const repo = await scenarioRepo(join(dir, 'evals/repos/gilded-rose'));
  const { deps } = setup(repo, {
    repo: undefined,
    results: undefined,
    transcripts: undefined,
    log: (line) => lines.push(line),
  });
  const { file } = await runEval(config('good', { runs: 1 }), deps);
  assert.equal(file, join(dir, 'evals/results/gilded-rose/fake--good--no-skills.jsonl'));
  const stdout = join(dir, 'evals/transcripts/gilded-rose/fake--good--no-skills/run-1.stdout');
  assert.ok(existsSync(stdout));
  assert.deepEqual(lines, ['fake--good--no-skills run 1: {"mutationScore":100}']);
});

const SCRIPT = fileURLToPath(new URL('./run-eval.mjs', import.meta.url));

test('the command line prints the error and exits 1', () => {
  const run = spawnSync(process.execPath, [SCRIPT, '--harness', 'nope'], { encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /--harness must be one of/);
});
