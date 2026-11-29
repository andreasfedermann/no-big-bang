# 12. Eval runner: harnesses, isolation and results

Date: 2026-11-29

## Status

Accepted

## Context

The release bar (ADR 6) compares runs with and without skills: same model,
same harness, same task, at least five runs each. Issue 9 needs a runner for
one configuration of model, harness and skillset version. Three things can
spoil the comparison. A run may see the maintainer's own agent setup, such
as global instructions, skills and MCP servers. Then "without skills" is
not without skills. A run may bill an API key in the environment. And
results kept only on one machine cannot back a public claim.

## Decision

### Harnesses

- The runner supports Claude Code (`claude -p`) and Codex (`codex exec`).
  Each harness has an adapter: where it looks for project skills, how it
  authenticates, how it is called headless and how its output is read.
- Skills are copied unchanged from `skills/` at a git ref. Only their
  install location differs per adapter (`.claude/skills`, `.agents/skills`).
- A fake harness copies a fixture net into the workspace. Tests and CI use
  it, so they spend no tokens. Real runs are started by hand.

### Isolation

- Each run gets a fresh copy of the scenario repository and a fresh `HOME`
  with its own `CLAUDE_CONFIG_DIR` or `CODEX_HOME`.
- The agent gets an allowlisted environment. API keys never reach it.
- Authentication uses the maintainer's subscription, not a paid API key.
  Claude Code gets a token from `claude setup-token` through
  `CLAUDE_CODE_OAUTH_TOKEN`. Codex gets a symlink to the existing login. A
  copy would go stale when Codex rotates the refresh token.
- Claude Code runs with `--strict-mcp-config`, `--setting-sources project`
  and its bash sandbox. Codex runs with `--ignore-user-config` and the
  `workspace-write` sandbox.

### Results

- Each run appends one JSON line to
  `evals/results/<scenario>/<harness>--<model>--<skillset>.jsonl`. The
  skillset part is `no-skills` or `skills-<commit>`. The line holds the
  configuration, harness version, timing, token usage and the scorer's
  output. These files are committed, as evidence for ADR 6.
- Transcripts go to `evals/transcripts/`, which is not committed.
- A run that times out is recorded and scored: that is the agent's failure.
  A harness that exits non-zero stops the runner and records nothing:
  that is a setup failure, such as missing auth (ADR 10, fail loudly).

## Consequences

- Runs on different machines see the same agent setup, apart from the
  harness version, which every line records.
- Token usage is recorded, but cost is not. On a subscription it is not
  billed per run.
- A third harness needs one adapter and its tests, not a new runner.
- Committed results are public. Held-out results (ADR 7) must not go
  there; they need their own place when issue 11 lands.
