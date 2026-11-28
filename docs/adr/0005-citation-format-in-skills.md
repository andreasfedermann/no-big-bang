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
- A paragraph is a run of non-blank lines. A list without blank lines counts
  as one paragraph, so its last item carries the citation.
- A citation is a parenthesis at the very end of the paragraph that holds an
  author and a year, or the words `own decision`. Several sources are
  separated by semicolons, e.g. `(Beck 2023; Fowler 2018)`.
- Exempt are YAML front matter, fenced code, tables, headings, HTML comments
  and `references.md` itself.

Example:

```markdown
Never fix a bug you find while characterizing. Record it as a new
issue instead. (Feathers 2004, ch. 13)

Timebox the loop at 10-20 % of the budget. (own decision)
```

## Consequences

- Readers can tell sourced rules from our own decisions at a glance.
- Skills stay short, sources stay complete.
- An introduction such as "Run these steps:" needs a citation too, unless it
  sits directly above its list without a blank line.
- The check does not verify that a cited source exists in `references.md`.
