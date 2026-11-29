// Runs one eval configuration (model x harness x skillset version) several
// times and appends one JSON line per run to evals/results/ (issue 9, ADR 6).
//
// Run: npm run eval:run -- --harness claude --model sonnet --skills none
//      npm run eval:run -- --harness codex --model gpt-5.5 --skills main --runs 5
//
// --skills is `none` or a git ref; the runner installs skills/ at that ref.
// Each run gets a fresh copy of the scenario repo and a fresh HOME, so your
// own agent configuration (global instructions, skills, MCP servers) and
// any API key in your environment never reach the agent. Authentication
// uses your subscription: CLAUDE_CODE_OAUTH_TOKEN or your codex login.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import {
  appendFile,
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs as parseCli } from 'node:util';
import { sha256, VARIANT_SHA256 } from './gilded-rose-variant.mjs';
import { harnesses } from './harnesses.mjs';
import { score as scorePhase4 } from './score-phase-4.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(here, '../..');

export const SCENARIOS = {
  'gilded-rose': {
    repo: 'evals/repos/gilded-rose',
    fetch: 'npm run fetch:gilded-rose',
    // Checksums of what a fresh fetch writes. An older copy would be
    // measured silently against code that no longer matches the scorer.
    expected: async () => ({
      'src/stockroom.js': VARIANT_SHA256,
      'TASK.md': sha256(await readFile(join(ROOT, 'evals/scenarios/gilded-rose/TASK.md'))),
    }),
  },
};

export async function checkRepo(repo, expected, fetch) {
  const refetch = `delete it, run \`${fetch}\`, then \`npm ci\` in it`;
  if (!existsSync(join(repo, 'node_modules'))) {
    throw new Error(`${repo} is not ready: run \`${fetch}\`, then \`npm ci\` in it`);
  }
  for (const [path, sum] of Object.entries(expected)) {
    const file = join(repo, path);
    if (!existsSync(file) || sha256(await readFile(file)) !== sum) {
      throw new Error(`${repo} is out of date (${path} is missing or differs): ${refetch}`);
    }
  }
}

const OPTIONS = {
  harness: { type: 'string' },
  model: { type: 'string' },
  skills: { type: 'string' },
  runs: { type: 'string', default: '5' },
  scenario: { type: 'string', default: 'gilded-rose' },
  'timeout-minutes': { type: 'string', default: '30' },
  keep: { type: 'boolean', default: false },
};

const oneOf = (choices) => Object.keys(choices).join(', ');

const positiveInt = (name, text) => {
  if (!/^[1-9]\d*$/.test(text)) throw new Error(`--${name} must be a positive integer`);
  return Number(text);
};

export function parseArgs(argv) {
  const { values } = parseCli({ args: argv, options: OPTIONS, strict: true });
  if (!Object.hasOwn(harnesses, values.harness)) {
    throw new Error(`--harness must be one of: ${oneOf(harnesses)}`);
  }
  if (!values.model) throw new Error('--model is required');
  if (!values.skills) throw new Error('--skills is required: none or a git ref');
  if (!Object.hasOwn(SCENARIOS, values.scenario)) {
    throw new Error(`--scenario must be one of: ${oneOf(SCENARIOS)}`);
  }
  return {
    harness: values.harness,
    model: values.model,
    skills: values.skills,
    scenario: values.scenario,
    runs: positiveInt('runs', values.runs),
    timeoutMs: positiveInt('timeout-minutes', values['timeout-minutes']) * 60_000,
    keep: values.keep,
  };
}

// File name of one configuration. ASCII only (ADR 1).
export function slug({ harness, model }, skillset) {
  const safeModel = model.toLowerCase().replace(/[^a-z0-9.-]+/g, '-');
  const skills = skillset ? `skills-${skillset.commit.slice(0, 12)}` : 'no-skills';
  return `${harness}--${safeModel}--${skills}`;
}

export const nextRun = (jsonl) => jsonl.split('\n').filter((line) => line.trim() !== '').length + 1;

// Only what a shell needs. Everything else, API keys included, stays out.
const KEEP = ['PATH', 'LANG', 'LC_ALL', 'TERM', 'TMPDIR', 'USER', 'SHELL'];

export function isolatedEnv(source, home, extra) {
  const env = { HOME: home };
  for (const key of KEEP) if (source[key] !== undefined) env[key] = source[key];
  return { ...env, ...extra };
}

export function execHarness(cmd, args, { cwd, env, timeoutMs }) {
  const run = spawnSync(cmd, args, {
    cwd,
    env,
    input: '',
    encoding: 'utf8',
    timeout: timeoutMs,
    killSignal: 'SIGKILL',
    maxBuffer: 256 * 1024 * 1024,
  });
  const timedOut = run.error?.code === 'ETIMEDOUT';
  if (run.error && !timedOut) throw new Error(`cannot run ${cmd}: ${run.error.message}`);
  return { status: run.status, stdout: run.stdout, stderr: run.stderr, timedOut };
}

// Extracts skills/ at a git ref. Returns null for `none`.
export async function resolveSkillset(ref, root) {
  if (ref === 'none') return null;
  const git = (...args) => execFileSync('git', args, { cwd: root });
  const commit = git('rev-parse', '--verify', `${ref}^{commit}`).toString().trim();
  const dir = await mkdtemp(join(tmpdir(), 'eval-skills-'));
  try {
    const tar = git('archive', '--format=tar', commit, '--', 'skills');
    execFileSync('tar', ['-x', '-C', dir], { input: tar });
    const skillsDir = join(dir, 'skills');
    const names = await readdir(skillsDir);
    const skills = names.filter((name) => existsSync(join(skillsDir, name, 'SKILL.md')));
    if (skills.length === 0) throw new Error(`no skills/*/SKILL.md at ${ref} (${commit})`);
    return { ref, commit, dir: skillsDir, cleanup: dir };
  } catch (error) {
    await rm(dir, { recursive: true });
    throw error;
  }
}

export function record({ config, skillset, harnessVersion, run, startedAt, durationMs, outcome }) {
  return {
    scenario: config.scenario,
    harness: config.harness,
    harnessVersion,
    model: config.model,
    reportedModels: outcome.parsed.reportedModels,
    skillset: skillset ? { ref: skillset.ref, commit: skillset.commit } : null,
    run,
    startedAt: new Date(startedAt).toISOString(),
    durationMs,
    timedOut: outcome.timedOut,
    usage: outcome.parsed.usage,
    score: outcome.score,
  };
}

const NOTHING_PARSED = { finalAnswer: null, reportedModels: null, usage: null };

// One agent run in a fresh workspace and a fresh HOME, then the score.
// The workspace is deleted afterwards unless the run fails or --keep is set.
export async function runOnce({ config, skillset, repo, transcript, sourceEnv, score, clock }) {
  const adapter = harnesses[config.harness];
  const base = await mkdtemp(join(tmpdir(), 'eval-run-'));
  const workspace = join(base, 'workspace');
  const home = join(base, 'home');
  try {
    const auth = adapter.auth(sourceEnv, home);
    await cp(repo, workspace, { recursive: true, verbatimSymlinks: true });
    await mkdir(home);
    for (const link of auth.links) {
      await mkdir(dirname(link.path));
      await symlink(link.target, link.path);
    }
    if (skillset) await cp(skillset.dir, join(workspace, adapter.skillsDir), { recursive: true });
    // Stryker disable next-line StringLiteral: equivalent, spawn turns a Buffer into the same text.
    const prompt = await readFile(join(workspace, 'TASK.md'), 'utf8');
    const { cmd, args } = adapter.command({ prompt, model: config.model, workspace });
    const env = isolatedEnv(sourceEnv, home, auth.env);
    const startedAt = clock();
    const result = execHarness(cmd, args, { cwd: workspace, env, timeoutMs: config.timeoutMs });
    const durationMs = clock() - startedAt;
    await mkdir(dirname(transcript), { recursive: true });
    await writeFile(`${transcript}.stdout`, result.stdout);
    await writeFile(`${transcript}.stderr`, result.stderr);
    if (!result.timedOut && result.status !== 0) {
      throw new Error(`${config.harness} exited with status ${result.status}`);
    }
    const parsed = result.timedOut ? NOTHING_PARSED : adapter.parse(result.stdout);
    await writeFile(`${transcript}.answer.md`, parsed.finalAnswer ?? '');
    const outcome = { timedOut: result.timedOut, parsed, score: await score(workspace) };
    if (!config.keep) await rm(base, { recursive: true });
    return { startedAt, durationMs, outcome, workspace };
  } catch (error) {
    error.message += `\nworkspace kept at ${base}; transcript at ${transcript}.*`;
    throw error;
  }
}

function harnessVersion(adapter, env) {
  const { cmd, args } = adapter.versionCommand;
  return execFileSync(cmd, args, { env, encoding: 'utf8' }).trim();
}

// Runs all runs of one configuration. Paths and dependencies can be
// replaced, so tests run it without touching evals/results/.
export async function runEval(
  config,
  {
    root = ROOT,
    repo = join(root, SCENARIOS[config.scenario].repo),
    results = join(root, 'evals/results'),
    transcripts = join(root, 'evals/transcripts'),
    sourceEnv = process.env,
    score = scorePhase4,
    clock = Date.now,
    log = console.log,
    expected,
  } = {},
) {
  const scenario = SCENARIOS[config.scenario];
  await checkRepo(repo, expected ?? (await scenario.expected()), scenario.fetch);
  const adapter = harnesses[config.harness];
  const version = harnessVersion(adapter, sourceEnv);
  const skillset = await resolveSkillset(config.skills, root);
  const name = slug(config, skillset);
  const file = join(results, config.scenario, `${name}.jsonl`);
  await mkdir(dirname(file), { recursive: true });
  const records = [];
  try {
    for (let i = 0; i < config.runs; i++) {
      const run = nextRun(existsSync(file) ? await readFile(file, 'utf8') : '');
      const transcript = join(transcripts, config.scenario, name, `run-${run}`);
      const once = await runOnce({ config, skillset, repo, transcript, sourceEnv, score, clock });
      const line = record({ config, skillset, harnessVersion: version, run, ...once });
      await appendFile(file, `${JSON.stringify(line)}\n`);
      records.push(line);
      log(`${name} run ${run}: ${JSON.stringify(line.score)}`);
    }
  } finally {
    if (skillset) await rm(skillset.cleanup, { recursive: true });
  }
  return { file, records };
}

// Stryker disable all: entry point. It runs only as a child process, which
// Stryker cannot attribute; run-eval.test.mjs checks its error path.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const { file } = await runEval(parseArgs(process.argv.slice(2)));
    console.log(`appended to ${file}`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
