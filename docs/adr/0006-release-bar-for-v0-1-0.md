# 6. Release bar for v0.1.0

Date: 2026-11-28

## Status

Accepted

## Context

The repository is public while it is being built, so progress is visible.
It is announced only when it is useful. Without a fixed bar, "useful" drifts.
A skillset that does not measurably help is just another prompt collection.

## Decision

The repository is public from the start. v0.1.0 is released and announced
only when all of the following hold:

1. **At least one phase is complete:** skill, artifact schema, guardrail and eval.
2. **The eval shows a measurable advantage over a run without skills.** Same
   model, same harness, same task, at least five runs per configuration.
   The advantage counts if the median with skills beats the best run
   without skills. (own decision)
3. **CI is green and enforces ADR 1, 2 and 5:** language and file names,
   commit format, citations in skills.
4. **Installation works** with `npx skills add <owner>/no-big-bang`.
5. **The README** explains the problem, installation and one worked example.

## Consequences

- Visibility and announcement are separate. Nobody is pointed to the
  repository before it helps.
- If the eval shows no advantage, there is no release. The skill changes,
  not the bar.
- The bar depends on the eval setup, which therefore comes before the first
  skill.
