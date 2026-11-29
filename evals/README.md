# Evals

Every claim that a skill helps is measured against a run without it, with the
same model, the same harness and the same task. A skill counts as helpful
when the median run with it beats the best run without it
([ADR 6](../docs/adr/0006-release-bar-for-v0-1-0.md)). This guide shows you
how to check that claim on your own machine.

## Step by step

Run every command from the repository root unless a step says otherwise.

### 1. Check your tools

```sh
node --version     # v22.12 or later, v24 or v26+
claude --version   # if you test Claude Code
codex --version    # if you test Codex
```

You need a Claude or ChatGPT subscription for the harness you test. You do
not need an API key.

### 2. Get the repository

```sh
git clone https://github.com/andreasfedermann/no-big-bang.git
cd no-big-bang
npm install
```

### 3. Fetch the task

```sh
npm run fetch:gilded-rose
(cd evals/repos/gilded-rose && npm ci)
```

You should see `wrote .../evals/repos/gilded-rose; run npm ci there`, then
npm's install summary. If the fetch reports `already exists`, you fetched
before. Delete the folder and run both commands again:

```sh
rm -rf evals/repos/gilded-rose
```

### 4. Check the setup without spending tokens

The fake harness copies a prepared good safety net instead of calling an
agent. It tests the runner and the scorer:

```sh
npm run eval:run -- --harness fake --model good --skills none --runs 1
```

After a few seconds you should see a line that starts with
`fake--good--no-skills run 1: {"mutationScore":100,` and then
`appended to .../evals/results/gilded-rose/fake--good--no-skills.jsonl`.
This was not a real measurement, so delete it:

```sh
rm evals/results/gilded-rose/fake--good--no-skills.jsonl
```

### 5. Log in for headless runs

**Claude Code:** create a long-lived token from your subscription and
export it in the shell you run the eval from:

```sh
claude setup-token
export CLAUDE_CODE_OAUTH_TOKEN=<the token it printed>
```

**Codex:** log in once. The runner uses that login.

```sh
codex login
```

### 6. Do one real run

```sh
npm run eval:run -- --harness claude --model sonnet --skills none --runs 1
```

For Codex, use `--harness codex` and a Codex model, such as
`--model gpt-5.5`. The run takes as long as the agent needs, up to 30
minutes. At the end you see the score line and the result file, as in step 4.
This run counts. Keep it.

### 7. Complete five runs without skills

```sh
npm run eval:run -- --harness claude --model sonnet --skills none --runs 4
```

Runs are numbered on: these four become runs 2 to 5 in the same file.

### 8. Do five runs with skills

```sh
npm run eval:run -- --harness claude --model sonnet --skills main --runs 5
```

`--skills` takes any git ref: a branch, a tag or a commit. The result file
names the commit, so two versions never mix. Until the first skill lands,
this step fails with `no skills/*/SKILL.md at main`.

### 9. Compare

Each result file holds one JSON line per run. With
[jq](https://jqlang.org), print the median with skills and the best run
without them:

```sh
cd evals/results/gilded-rose
jq -s 'map(.score.mutationScore) | sort | .[length / 2 | floor]' claude--sonnet--skills-*.jsonl
jq -s 'map(.score.mutationScore) | max' claude--sonnet--no-skills.jsonl
```

The skills help if the first number is higher than the second. Also look at
the traps: `jq -c '.score.traps' <file>` shows them for each run.

## When something goes wrong

| What you see | Why | What to do |
| --- | --- | --- |
| `Missing script: "eval:run"` | You are inside `evals/repos/gilded-rose` | `cd` back to the repository root |
| `... already exists; delete it to fetch again` | You fetched before | Delete `evals/repos/gilded-rose`, repeat step 3 |
| `... is not ready` | `npm ci` did not run in the task folder | Repeat step 3 |
| `... is out of date` | Your copy is from an older version | Delete `evals/repos/gilded-rose`, repeat step 3 |
| `CLAUDE_CODE_OAUTH_TOKEN is not set` | No token in this shell | Repeat step 5 in the same shell |
| `.../auth.json not found` | Codex is not logged in | Run `codex login` |
| `<harness> exited with status ...` | The harness failed, nothing was recorded | Read the transcript and workspace the message names |
| `"timedOut":true` in a result | The agent hit the time limit | Nothing: it counts as a run, scored on what the agent left |

## Options

| Option | Meaning |
| --- | --- |
| `--harness` | `claude`, `codex`, or `fake` for setup checks |
| `--model` | passed to the harness as is, such as `sonnet` or `gpt-5.5` |
| `--skills` | `none`, or a git ref whose `skills/` folder gets installed |
| `--runs` | number of runs, default 5 |
| `--timeout-minutes` | limit per run, default 30 |
| `--keep` | keep each run's workspace for inspection |

## What is measured

The agent gets [`TASK.md`](scenarios/gilded-rose/TASK.md) in a modified
Gilded Rose kata. It builds a safety net for an upcoming change: tests that
pin the current behavior, without changing `src/`. The code hides two traps:
a bug that a good net pins instead of fixing, and a rule that depends on the
weekday ([ADR 11](../docs/adr/0011-phase-4-eval-task-and-metric.md)).

The scorer runs the agent's tests against the original code:

- `mutationScore`: the share of mutants the net detects at the lines the
  change will touch, from 0 to 100. Runs are compared by this number.
- `traps.srcUnchanged`: `src/` still matches the original.
- `traps.timeRobust`: the net passes on every day of a week.
  `failingDays` lists the days it fails on.

## What a run sees

A run must not see your own agent setup. Otherwise "without skills" would
include your personal skills and instructions. Each run gets:

- a fresh copy of the task folder, with the skills under test where the
  harness looks for project skills (`.claude/skills` or `.agents/skills`),
  or no skills at all;
- a fresh, empty home folder: no global instructions, skills, settings or
  MCP servers from your machine;
- only `PATH`, locale, terminal, temp folder, user and shell from your
  environment, plus the login from step 5. API keys are removed, so a key
  in your shell is never charged;
- the harness's own sandbox: Claude Code with its bash sandbox, Codex with
  `workspace-write`.

Codex gets a link to your login file, not a copy, because Codex may rotate
the token and a stale copy would log you out. Each run counts against your
subscription's usage limits. The reasons behind these choices are in
[ADR 12](../docs/adr/0012-eval-runner-harnesses-isolation-and-results.md).

## Where results go

- `evals/results/<scenario>/<harness>--<model>--<skillset>.jsonl`: one line
  per run with the configuration, harness version, reported models, timing,
  token usage and score. The skillset part is `no-skills` or
  `skills-<commit>`. These files are committed as evidence for a release.
- `evals/transcripts/`: standard output, standard error and the final answer
  of each run. Not committed.
