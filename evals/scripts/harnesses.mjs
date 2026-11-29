// Harness adapters for the eval runner (issue 9).
// An adapter knows where its harness looks for project skills, how to
// authenticate without an API key, how to call it headless and how to read
// its output. The skills themselves stay unchanged: only their install
// location differs per harness (ADR 10, goal 5).
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Claude Code: bash runs in its own sandbox, edits need no prompt.
const CLAUDE_SETTINGS = JSON.stringify({
  sandbox: { enabled: true, autoAllowBashIfSandboxed: true },
});

function parseClaude(stdout) {
  const out = JSON.parse(stdout);
  if (out.is_error) throw new Error(`claude reported an error: ${out.result}`);
  const u = out.usage;
  return {
    finalAnswer: out.result,
    reportedModels: Object.keys(out.modelUsage ?? {}),
    usage: {
      inputTokens: u.input_tokens + u.cache_creation_input_tokens + u.cache_read_input_tokens,
      cachedInputTokens: u.cache_read_input_tokens,
      outputTokens: u.output_tokens,
      turns: out.num_turns,
    },
  };
}

function parseCodex(stdout) {
  const events = stdout
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line));
  const failure = events.find((e) => e.type === 'turn.failed' || e.type === 'error');
  if (failure) throw new Error(`codex reported an error: ${JSON.stringify(failure)}`);
  const turns = events.filter((e) => e.type === 'turn.completed');
  if (turns.length === 0) throw new Error('codex output has no completed turn');
  const sum = (key) => turns.reduce((total, e) => total + (e.usage[key] ?? 0), 0);
  const messages = events.filter(
    (e) => e.type === 'item.completed' && e.item.type === 'agent_message',
  );
  return {
    finalAnswer: messages.at(-1)?.item.text ?? null,
    reportedModels: null,
    usage: {
      // OpenAI counts cached tokens as part of the input tokens.
      inputTokens: sum('input_tokens'),
      cachedInputTokens: sum('cached_input_tokens'),
      outputTokens: sum('output_tokens'),
      turns: null,
    },
  };
}

export const FAKE_AGENT = fileURLToPath(new URL('./fake-agent.mjs', import.meta.url));

export const harnesses = {
  claude: {
    skillsDir: '.claude/skills',
    versionCommand: { cmd: 'claude', args: ['--version'] },
    // Subscription token from `claude setup-token`; no API key, no keychain.
    auth(source, home) {
      const token = source.CLAUDE_CODE_OAUTH_TOKEN;
      if (!token) {
        throw new Error('CLAUDE_CODE_OAUTH_TOKEN is not set; create one with `claude setup-token`');
      }
      return {
        env: { CLAUDE_CODE_OAUTH_TOKEN: token, CLAUDE_CONFIG_DIR: join(home, '.claude') },
        links: [],
      };
    },
    command: ({ prompt, model }) => ({
      cmd: 'claude',
      args: [
        '-p',
        prompt,
        '--model',
        model,
        '--output-format',
        'json',
        '--no-session-persistence',
        '--strict-mcp-config',
        '--setting-sources',
        'project',
        '--settings',
        CLAUDE_SETTINGS,
        '--permission-mode',
        'bypassPermissions',
      ],
    }),
    parse: parseClaude,
  },
  codex: {
    skillsDir: '.agents/skills',
    versionCommand: { cmd: 'codex', args: ['--version'] },
    // ChatGPT login from `codex login`. A symlink, not a copy: codex may
    // rotate the refresh token, and a stale copy would log you out.
    auth(source, home) {
      const codexHome = source.CODEX_HOME ?? join(source.HOME, '.codex');
      const authFile = join(codexHome, 'auth.json');
      if (!existsSync(authFile)) throw new Error(`${authFile} not found; run \`codex login\``);
      const isolated = join(home, '.codex');
      return {
        env: { CODEX_HOME: isolated },
        links: [{ target: authFile, path: join(isolated, 'auth.json') }],
      };
    },
    command: ({ prompt, model, workspace }) => ({
      cmd: 'codex',
      args: [
        'exec',
        '--json',
        '--model',
        model,
        '--skip-git-repo-check',
        '--sandbox',
        'workspace-write',
        '--ephemeral',
        '--ignore-user-config',
        '--cd',
        workspace,
        '--',
        prompt,
      ],
    }),
    parse: parseCodex,
  },
  // Stands in for an agent in tests: the model name picks a fixture net.
  fake: {
    skillsDir: '.agents/skills',
    versionCommand: { cmd: process.execPath, args: [FAKE_AGENT, '--version'] },
    auth: () => ({ env: {}, links: [] }),
    command: ({ model }) => ({ cmd: process.execPath, args: [FAKE_AGENT, model] }),
    parse: (stdout) => ({
      finalAnswer: JSON.parse(stdout).result,
      reportedModels: null,
      usage: null,
    }),
  },
};
