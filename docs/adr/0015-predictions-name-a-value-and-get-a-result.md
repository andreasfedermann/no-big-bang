# 15. Predictions name a value and get a result

Date: 2026-11-29

## Status

Accepted

Amends ADR 13.

## Context

The first pull requests under ADR 13 (PR 34 and PR 35) showed three gaps.
A prediction was written as a question: "We want to find out if Sonnet
solves this task." A question cannot be wrong, so it marks no gap in the
theory. After the measurement, the result ended up inside the prediction,
so the two were hard to tell apart. And the agent only pointed out language
errors, although ADR 13 asks it to compare the explanation with the
artifacts. A theory that said "each model in each harness" contradicted the
ADR it explained, and only a content check caught that.

## Decision

- A prediction names the one result the change should move and the value
  the maintainer expects, for example "Sonnet without skills scores below
  95." A question or "all checks pass" is not a prediction. A change
  without a measurement says "No measurement in this change."
- Below the prediction, a `Result:` line holds the measured value. The agent
  fills it in after the measurement: it is a fact, not an explanation. The
  prediction stays as written, even when the result proves it wrong.
- The pull request check ignores the `Result:` line, so a result alone does
  not count as a prediction.
- Besides language errors, the agent compares the theory with the diff and
  names content gaps. Each gap is closed by the maintainer or accepted
  before the pull request opens.

## Consequences

- A wrong prediction stays visible next to its result. That is the point:
  it shows where the theory was off, as with the phase 4 task that scored
  100 where the maintainer expected at most 95.
- The template carries an empty `Result:` line. An unchanged template still
  fails the check.
- Content checks take one more round in the conversation before a pull
  request opens.
