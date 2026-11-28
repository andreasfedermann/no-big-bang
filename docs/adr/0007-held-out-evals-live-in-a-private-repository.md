# 7. Held-out evals live in a private repository

Date: 2026-11-28

## Status

Accepted

## Context

Well-known katas such as Gilded Rose have many published solutions, which may
be part of a model's training data. Public eval tasks and expectations can
enter future training data as well. A benchmark that models have seen
measures memory, not the skillset. This repository is public.

## Decision

- Public evals use modified variants of known katas, not the originals.
- A held-out part of the evals lives in a separate private repository. It is
  never committed to this repository, not even temporarily.
- The eval scripts fetch the held-out part only when they have access to it.
  Without access, they run the public part only.
- Results from the held-out part are published as aggregate numbers only,
  never with tasks or expectations.

## Consequences

- Public results stay reproducible for everyone; held-out results are
  reproducible only for maintainers.
- The release bar (ADR 6) can rely on held-out runs, so a skill cannot pass
  by matching memorized solutions.
- A held-out task that leaks must be replaced, not reused.
