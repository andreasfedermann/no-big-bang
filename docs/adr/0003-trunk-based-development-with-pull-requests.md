# 3. Trunk-based development with pull requests

Date: 2026-11-28

## Status

Accepted

## Context

The phase model asks for short-lived branches and frequent integration instead
of long refactoring branches (Humble, Farley 2010). Agents work on this
repository as well as humans. Their changes need the same checks and a human
review before they land.

## Decision

- `main` is protected. Nobody pushes to it directly.
- Every change goes through a short-lived branch and a pull request.
- Branch names follow the commit type: `feat/…`, `fix/…`, `chore/…`, `docs/…`.
- Pull requests need green CI before merging.
- Merge by squash or rebase. No merge commits, so the history stays linear
  and every commit on `main` follows ADR 2.

## Consequences

- Each change is reviewed and checked, including changes by agents.
- A solo maintainer pays a small overhead per change.
- Squash merges turn the pull request title into the commit subject, so it
  must follow ADR 2 as well.
