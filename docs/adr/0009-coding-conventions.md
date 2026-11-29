# 9. Coding conventions

Date: 2026-11-29

## Status

Accepted

## Context

The repository now holds code: guardrail scripts in `.github/scripts/` and
eval scripts in `evals/scripts/`. A few conventions grew implicitly while
writing them, but nothing states or enforces them. Guardrails are enforced
mechanically, not just described (ADR 2), and style is no exception.

## Decision

- **Biome** lints and formats all JavaScript and JSON. One tool replaces
  ESLint plus Prettier and runs fast enough for every commit.
- **Enforcement:** lefthook runs Biome on `pre-commit`; CI runs it as the
  required check `lint`. A deliberately misformatted file must turn the check
  red before it counts as done (ADR 8).
- **Modules:** ES modules as `.mjs`; Node built-ins through the `node:`
  prefix.
- **Scripts start with a header comment:** what the script does and which
  ADR it serves, for example `// Fails if ... (ADR 2).`
- **Shell scripts** are POSIX `sh` with `set -eu`.
- **Pinning:** dependencies use exact versions; GitHub Actions are pinned by
  commit SHA with the version as a comment.
- **Reformatting** existing files is a structural change and goes into its
  own `style:` commit, never together with a behavioral change.

## Consequences

- Style discussions end in the Biome config, not in reviews.
- The first Biome run reformats existing files in a separate commit.
- Contributors need `npm install` for the pre-commit hook, as for commitlint.
