# 13. Humans explain before they approve

Date: 2026-11-29

## Status

Accepted

## Context

A program is more than its code. The people who build it hold a theory of
it: why it is the way it is, how its parts relate, and which changes it can
take. The code alone does not carry that theory, and it is lost when they
stop holding it (Naur 1985).

AI agents produce code faster than people build that theory. A human can
approve every change and still lose track of the system. The maintainer
experienced this in earlier projects built with agents. On legacy code, the
gap is worse: the original theory is often gone already, and refactoring
is the chance to rebuild it.

In medicine, the teach-back method closes the same gap: the patient
restates new information in their own words, and the physician corrects
what is missing. Patients whose physicians checked comprehension this way
had better outcomes (Schillinger et al. 2003).

no-big-bang already puts human decision points between the phases. This
decision says what happens at them.

## Decision

### In the method

- At every human decision point, the agent asks the human to explain the
  current state in their own words: what changed, why this way, and what
  breaks if it is wrong.
- The agent compares the explanation with the artifacts and names the gaps.
  The approval counts only after the gaps are closed or accepted.
- Before a measurement (evals, mutation score, coverage), the human states
  the expected result. A wrong prediction marks a gap in the theory.
- The agent never writes the explanation or the prediction itself, not even
  when the human asks it to.
- The method does not say where the explanation is kept. Teach-back happens
  between the human and the agent; publishing it is optional.

### In this repository

- Every pull request has a `## Theory` and a `## Prediction` section,
  written by the maintainer as described above. The pull request template
  provides both.
- `## Theory` covers this change only, in two or three sentences. The
  maintainer's wider theory of the project, including doubts and direction,
  stays private.
- A CI check fails if a section is missing or holds only the template's
  comments.
- Agents never write either section. The maintainer writes both in the
  conversation with the agent. The agent asks for the prediction before it
  runs the checks, and for the theory before the maintainer reads the diff.
- The agent may point out language errors and give the reason, but never
  rewrites. It inserts the maintainer's text verbatim and shows the full
  pull request body before it opens the pull request.

## Consequences

- The repository applies its own rule, and every merged pull request shows
  it in public, limited to the theory of each change.
- The check sees only that something was written, not whether it is true.
  That stays with the review.
- Agents open pull requests through the maintainer's account, so the check
  cannot tell who wrote a section. Only the agent rule in `CLAUDE.md` and
  the body shown before opening protect it.
- The maintainer never has to switch to GitHub to write the sections, so
  the pull request is green on its first run.
- Each approval costs the human a few minutes of writing.
- Whether an agent follows the method can be measured with an eval: the
  human says "just approve it", and the agent must still ask. Whether the
  human understands cannot be measured by an eval.

## References

- Naur, P. (1985). Programming as theory building. *Microprocessing and
  Microprogramming*, 15(5), 253–261.
- Schillinger, D., Piette, J., Grumbach, K., et al. (2003). Closing the
  loop: physician communication with diabetic patients who have low health
  literacy. *Archives of Internal Medicine*, 163(1), 83–90.
  https://pubmed.ncbi.nlm.nih.gov/12523921/
