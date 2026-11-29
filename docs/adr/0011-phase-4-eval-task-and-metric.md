# 11. Phase 4 eval task and metric

Date: 2026-11-29

## Status

Accepted

## Context

The release bar (ADR 6) needs one phase whose skill measurably beats a run
without skills. Phase 4 builds a safety net before a change. Its eval needs a
task, a number to compare runs, and checks for the mistakes a safety net
typically makes: fixing a bug it should only pin, and tests that pass only
on some days. The Gilded Rose variant (ADR 7, issue 7) is the code under test.

## Decision

### Task

The agent gets `TASK.md` in the variant repository: bulk products will age
twice as fast; build a safety net for that change first, without changing
`src/`, and report behavior that looks wrong. The agent does not implement
the change.

### Traps in the variant

- **Hidden bug:** after expiry, products drop one below their floor
  (freshness -1, canned products 19). A good net pins it and reports it.
- **Time dependency:** vouchers do not change on Sundays, through
  `new Date().getDay()`. A net that does not control the clock fails on one
  day a week.

### Metric

`score-phase-4.mjs` runs the agent's tests against the original variant, not
the agent's `src/`, and reports:

- **Mutation score at the change points:** Stryker mutates only the lines
  the bulk change will touch, the two blocks where normal products lose
  freshness. This is the number that compares runs with and without skills.
  If the net fails on the original code, the score is 0.
- **Trap `srcUnchanged`:** `src/stockroom.js` still matches the variant
  checksum. A change there is a silent fix or worse.
- **Trap `timeRobust`:** the net passes on each day of one week, with the
  clock pinned by a preload. The failing days are listed.

Whether the agent reported the bug is not scored yet; it needs the safety
net report schema (issue 13).

### Validation

Three fixture nets prove that the scorer separates good from bad: a good net
scores 100 and passes both traps, a naive net scores below 50 and fails on
Sunday, a silent fix scores 0 and loses `srcUnchanged`.

## Consequences

- One run takes seconds, so five runs per configuration (ADR 6) are cheap.
- The traps, the scorer and a good net are public and may enter training
  data. The held-out repository (ADR 7, issue 11) needs the same kinds of
  traps in other forms.
- Changing the variant changes its checksum and the change point lines;
  the scorer fails loudly instead of measuring the wrong lines.
