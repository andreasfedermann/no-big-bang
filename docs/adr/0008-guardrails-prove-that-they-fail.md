# 8. Guardrails prove that they fail

Date: 2026-11-29

## Status

Accepted

Amended by ADR 10.

## Context

Guardrails are enforced mechanically, not just described (ADR 2). A check
that never fails looks the same as a check that works: both stay green.
While building the repository's own checks, two of them looked correct and
were not:

- The path check missed tabs and newlines in file names, because git quotes
  and escapes such paths, which turns them into plain ASCII.
- The citation check skipped `references.md` in code that no test covered.
  Breaking that line on purpose left all tests green.

Both bugs surfaced only through deliberate violations.

## Decision

- Every guardrail script comes with unit tests next to it. CI runs them in
  the same job, before the check itself, so a broken checker cannot pass
  silently.
- A guardrail counts as done only after a deliberate violation turned it red
  in CI, and the fix turned it green again.
- Before merging a new guardrail, its tests are mutation-checked by hand:
  each exemption and each rule is broken on purpose, and the tests must
  fail. A surviving mutant needs a new test.
- A violation for a per-commit check goes on a throwaway branch or clone.
  A revert does not clear it: the bad commit stays in the range.
- This applies to the repository's own checks and to the guardrails the
  skillset ships in `guardrails/`.

## Consequences

- A green check means something: it has been seen red.
- Each guardrail costs a test file and a manual mutation run.
- The path check (`check-paths.sh`) predates this decision and has no unit
  tests yet.
- Mutation runs are not automated. A mutation testing tool may replace them
  once there are enough checks to justify it.
