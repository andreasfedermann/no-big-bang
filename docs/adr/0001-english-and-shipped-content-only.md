# 1. English and shipped content only

Date: 2026-11-28

## Status

Accepted

## Context

no-big-bang is meant to be used across harnesses and teams. The method was
first worked out in German, together with project planning and research notes.
A German skillset reaches a small audience. Working notes in a public
repository confuse users and stay in the git history forever.

## Decision

The repository contains only what it ships, and all of it is in English:
skills, README, ADRs, schemas, guardrails, evals, file and folder names, and
commit messages.

Working notes stay outside the repository. This covers project planning,
research drafts, naming discussions and anything in another language.

File and folder names use printable ASCII only. A CI check enforces this.
The language of the content is checked in review, not by a script. Every
change gets a human review (ADR 3), and a word-based heuristic would flag the
non-English sources that skills cite.

The method itself is part of what the repository ships. It enters the
repository as an English document once its critical review is done.

## Consequences

- Contributors outside the German-speaking world can read and change everything.
- Nothing has to be removed from the history before or after going public.
- Until the method document exists, skills must carry their own sources
  (see ADR 5).
- A decision that rests on research records its sources in the ADR itself,
  since the research notes are not in the repository.
- Paths work the same on every file system. Non-ASCII names break under
  different Unicode normalization on macOS and Linux.
- Non-English text that slips into a pull request is caught only by the
  reviewer.
- Conversations with maintainers may happen in any language. Only the
  repository content is English.
