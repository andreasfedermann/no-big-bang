# 5. Citation format in skills

Date: 2026-11-28

## Status

Accepted

## Context

Every statement in a skill must have a literature source or be marked as our
own decision. Agents read skills top to bottom. Footnotes force them to jump,
and long citations make skills longer, which tends to lower success rates
(ETH Zürich, via InfoQ 2026).

## Decision

- A short citation closes each paragraph: author, year and, where useful,
  chapter. Our own decisions are marked as such.
- Full references live in one shared `references.md`.
- A CI check flags paragraphs in skills without a citation.

Example:

```markdown
Never fix a bug you find while characterizing. Record it as a new
issue instead. (Feathers 2004, ch. 13)

Timebox the loop at 10-20 % of the budget. (own decision)
```

## Consequences

- Readers can tell sourced rules from our own decisions at a glance.
- Skills stay short, sources stay complete.
- The CI check needs a clear definition of "paragraph" and of exempt blocks
  such as code, tables and headings.
