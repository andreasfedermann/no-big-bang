# 14. Release configurations

Date: 2026-11-29

## Status

Accepted

Amends ADR 6.

## Context

ADR 6 compares runs with the same model and the same harness, but it does
not say which models and harnesses count. A skillset can help one model and
not another, so no claim holds for all models. Users work with the current
models of their subscription, not with small or old ones. Models also change
every few months.

The first measurement showed a second gap. Codex runs at low reasoning
effort by default, and Claude Code at its own default. Two runs with
different effort do not compare the same thing, even with equal models.

## Decision

- The release bar of ADR 6 applies per configuration: one harness, one
  model and one reasoning effort.
- The release configurations are, for each supported harness, the vendor's
  most capable model and its go-to coding model, as the harness lists them
  at measurement time. On 2026-11-29 these are:

  | Harness | Most capable | Go-to coding model |
  | --- | --- | --- |
  | Claude Code | Opus 5.5 | Sonnet 5.5 |
  | Codex | GPT-6.2-Astra | GPT-6.2-Sol |

- Every run pins the reasoning effort to `medium`, a level both harnesses
  offer, and records it.
- A release needs the advantage on at least one configuration of each
  harness. It reports the result of every release configuration, including
  those where the skills do not help.
- When a vendor ships a new generation, it replaces the entry. Results of
  the old entry stay, labeled with their model; they do not count for the
  next release.

## Consequences

- A release needs 40 runs: four configurations, with and without skills,
  five runs each. They count against the maintainer's subscriptions, and the
  most capable models use the limits fastest.
- The runner needs an option for the reasoning effort, mapped to each
  harness's own flag.
- An eval task must leave headroom on the most capable model of each
  harness. The phase 4 task does not (issue 37).
- The README states the claim per configuration, not for "AI agents" in
  general.
