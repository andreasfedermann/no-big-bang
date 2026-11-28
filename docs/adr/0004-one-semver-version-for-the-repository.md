# 4. One SemVer version for the repository

Date: 2026-11-28

## Status

Accepted

## Context

The skills are connected by shared artifact schemas: assignment, findings,
issue list and backlog. A skill in one version only works with the others if
they agree on these schemas. Versioning each skill separately would create
combinations that nobody tests.

## Decision

- The whole repository carries one version following [SemVer 2.0](https://semver.org/).
- Releases are git tags like `v0.3.0`.
- release-please builds the changelog and the release pull request from
  Conventional Commits (see ADR 2).
- A breaking change is anything that breaks a user's existing setup, e.g. a
  removed or renamed schema field, a removed skill, or a stricter guardrail
  that rejects previously valid work.
- Until `1.0.0`, minor versions may contain breaking changes.

## Consequences

- Users install one consistent set of skills, schemas and guardrails.
- A change to a single skill bumps the version of the whole set.
- Benchmarks can name an exact skillset version (model × harness × version).
