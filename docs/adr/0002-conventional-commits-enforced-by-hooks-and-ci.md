# 2. Conventional Commits, enforced by hooks and CI

Date: 2026-11-28

## Status

Accepted

## Context

The skillset requires that structural and behavioral changes never share a
commit (Beck 2023). The repository should follow the same rule it teaches.
It also requires guardrails to be enforced mechanically, not just described.
A machine-readable commit format makes both possible and feeds the changelog
(see ADR 4).

## Decision

Commits follow [Conventional Commits 1.0](https://www.conventionalcommits.org/en/v1.0.0/).

- **Format:** `type(scope): subject`. Subject in imperative mood, English,
  at most 72 characters.
- **Scopes follow the top-level folder:** `skills`, `guardrails`, `schemas`,
  `evals`, `adr`, `docs`. Nothing finer: the subject names the skill or file,
  e.g. `feat(skills): add characterization tests to phase 4`. Changes to root
  files take no scope.
- **Body:** required when the reason is not obvious. It explains why, not what.
- **Footer:** references, e.g. `Refs: ADR-0003`. Breaking changes use `!`
  and a `BREAKING CHANGE:` footer.
- **Structure vs. behavior:** a `refactor:` commit must not change eval
  expectations or schemas. Expectations live in an `expected/` folder
  anywhere below `evals/`; schemas are everything below `schemas/`. The check
  works on paths only, so it does not depend on the eval format. With a
  `refactor:` pull request title, the whole pull request counts, since a
  squash merge turns it into one commit.

Enforcement runs at two levels with the same rules:

- **Locally:** lefthook runs commitlint and the structure-vs-behavior check
  on `commit-msg`. lefthook is a single binary and does not tie the
  repository to one language stack.
- **In CI:** the same checks are required status checks on pull requests.

## Consequences

- Wrong messages fail before they reach `main`.
- Evals must keep their expectations in `expected/` folders, or the
  structure-vs-behavior check cannot see them.
- Contributors need lefthook and Node (for commitlint via `npx`) to get local
  feedback. Without them, CI still catches violations.
