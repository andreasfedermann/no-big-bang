# 10. Architecture goals and testing

Date: 2026-11-29

## Status

Accepted

Amends ADR 8.

## Context

The repository's code grows with every guardrail and eval script. Without
stated goals, each script makes its own trade-offs. ADR 8 requires
deliberate violations for guardrails, but only for guardrails, and mutation
runs are manual. During the Gilded Rose eval (issue 7), a manual mutation run
found a missing boundary test in code that is not a guardrail.

## Decision

### Architecture goals

1. **DRY for knowledge:** every fact has one authoritative place (Hunt and
   Thomas 2019, topic 9). Example: test commands live in `package.json`;
   workflows call `npm test` or `npm run ...` instead of repeating them.
   Code that only looks alike is not a violation.
2. **Reproducible:** everything external is pinned, and fetched content is
   verified by checksum.
3. **Fail loudly:** a script either succeeds completely or exits non-zero
   with a message. It never yields a partial result silently.
4. **No runtime dependencies** in repository tooling. Dev tools are allowed
   and pinned exactly (ADR 9).
5. **Harness-independent:** nothing works in only one agent.

### Exceptions to DRY

- **Tests** spell out their expectations as literals (DAMP: descriptive and
  meaningful phrases). A helper that computes the expected value copies the
  bug it should catch.
- **Skills** must work on their own in any harness. Shared knowledge goes
  into reference files; short repetitions inside a skill are fine.

### Testing

- Every script has tests next to it as `*.test.mjs`.
- **Vitest** runs all repository tests, replacing `node:test`. The eval
  scenarios use Vitest too, so there is one test framework.
- **Stryker** with the Vitest runner mutation-tests all repository code. CI
  fails when the mutation score drops below a ratchet baseline. The baseline
  starts at the first measured score and only goes up.
- ADR 8 applies to all code, not just guardrails: code counts as done only
  after a deliberate violation turned its tests red.
- Tests clean up what they create, such as temporary directories.

## Consequences

- Stryker automates the mutation runs that ADR 8 left manual. Manual fault
  injection remains for what Stryker cannot mutate, such as shell scripts.
- Moving from `node:test` to Vitest adds a dev dependency and rewrites the
  existing test files once.
- A surviving mutant either gets a test or an explicit, commented exclusion
  in the Stryker config.
- Tests that fetch pinned upstream content need network access, which CI
  always has.
