# Evals

Every claim that a skill helps is measured against a run without it, with the
same model, the same harness and the same task. A skill counts as helpful
when the median run with it beats the best run without it
([ADR 6](../docs/adr/0006-release-bar-for-v0-1-0.md)). This folder holds the
tasks, the scorer and the runner, so you can check that claim yourself.

## The task

Phase 4 builds a safety net before a change. The agent gets
[`TASK.md`](scenarios/gilded-rose/TASK.md) in a modified Gilded Rose kata. It
writes tests that pin the current behavior and must not change `src/`. The
variant hides two traps: a bug that a good net pins instead of fixing, and a
rule that depends on the weekday
([ADR 11](../docs/adr/0011-phase-4-eval-task-and-metric.md)).

The scorer runs the agent's tests against the original code and reports:

- `mutationScore`: how many mutants at the lines the change will touch the
  net detects, from 0 to 100. This is the number runs are compared by.
- `traps.srcUnchanged`: `src/` still matches the original.
- `traps.timeRobust`: the net passes on every day of a week.

## Reproduce a measurement

You need Node 22.12+, 24 or 26+, and Claude Code or Codex with a
subscription login. You do not need an API key.

```sh
npm install
npm run fetch:gilded-rose
(cd evals/repos/gilded-rose && npm ci)
```

Run all commands from the repository root. Inside
`evals/repos/gilded-rose`, npm finds the task's own `package.json` and
reports `Missing script`.

The fetch refuses to overwrite an existing copy. Before the first run, the
runner checks the copy against the current variant and task. If it reports
the copy as out of date, delete `evals/repos/gilded-rose` and fetch again.

Then authenticate (see below) and run one configuration five times:

```sh
npm run eval:run -- --harness claude --model sonnet --skills none
npm run eval:run -- --harness claude --model sonnet --skills main
```

| Option | Meaning |
| --- | --- |
| `--harness` | `claude` or `codex` |
| `--model` | passed to the harness as is, such as `sonnet` or `gpt-5.5` |
| `--skills` | `none`, or a git ref whose `skills/` folder gets installed |
| `--runs` | number of runs, default 5 |
| `--timeout-minutes` | limit per run, default 30 |
| `--keep` | keep each run's workspace for inspection |

Start with `--runs 1` to check your setup before you spend five runs.

## Authentication without an API key

Runs use your subscription, never a billed API key. The runner removes API
keys from what the agent sees, so a key in your shell cannot be charged.

- **Claude Code:** run `claude setup-token` once and export the result as
  `CLAUDE_CODE_OAUTH_TOKEN`.
- **Codex:** log in with `codex login`. The runner links your login file
  into each run. It does not copy it, because Codex may rotate the token
  and a stale copy would log you out.

Each run counts against your subscription's usage limits.

## What a run sees

A run must not see your own agent setup. Otherwise "without skills" would
include your personal skills and instructions. Each run gets:

- a fresh copy of the task repository, with the skillset under test in the
  folder where the harness looks for project skills (`.claude/skills` or
  `.agents/skills`), or no skills at all;
- a fresh, empty home folder, so no global instructions, skills, settings
  or MCP servers from your machine apply;
- only `PATH`, locale, terminal, temp folder, user and shell from your
  environment, plus the login described above;
- the harness's own sandbox: Claude Code with its bash sandbox, Codex with
  `workspace-write`.

The reasons behind these choices are in
[ADR 12](../docs/adr/0012-eval-runner-harnesses-isolation-and-results.md).

## Results

Each run appends one JSON line to
`evals/results/<scenario>/<harness>--<model>--<skillset>.jsonl`. The skillset
part is `no-skills` or `skills-<commit>`, so a moving branch name cannot mix
two versions. A line holds the configuration, the harness version, the
models the harness reported, timing, token usage and the scorer's output.
Results are committed and form the evidence for a release.

The agent's output goes to `evals/transcripts/`, which is not committed:
standard output, standard error and the final answer of each run.

## When a run fails

- **Timeout:** the run is recorded with `timedOut: true` and scored on what
  the agent left. That is the agent's failure and part of the measurement.
- **The harness exits with an error,** for example on a missing login: the
  runner stops and records nothing, because this is a setup problem, not a
  result. The message names the transcript and the workspace it kept.

## Without tokens

`--harness fake` stands in for an agent: `--model good`, `naive` or
`silent-fix` copies a prepared net into the workspace. The tests use it, and
you can use it to check the runner and the scorer on your machine:

```sh
npm run eval:run -- --harness fake --model good --skills none --runs 1
```

This writes a real result file. Delete it afterwards.
