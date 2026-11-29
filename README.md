# no-big-bang

Skills for refactoring legacy code with AI agents, safely and step by step,
without a big-bang rewrite.

> **Status: work in progress, not usable yet.** The first release (v0.1.0) is
> published once it meets the [release bar](docs/adr/0006-release-bar-for-v0-1-0.md).
> Progress is tracked in the [milestones](../../milestones).

## Why

AI agents change code faster than people can review it. On legacy code
without a safety net, that speed becomes a risk. no-big-bang splits the work
into phases with clear handover artifacts and human decision points in
between: from clarifying why to refactor at all, through building a safety
net, to restructuring and anchoring the result.

At each decision point, the human explains the current state in their own
words before approving it, and the agent never writes that explanation.
Speed is worth little if nobody understands the system afterwards. We hold
ourselves to the same rule: every pull request here carries a short theory
of the change, written by the maintainer ([ADR 13](docs/adr/0013-humans-explain-before-they-approve.md)).

## What it will contain

- **Skills:** one per phase, in the open Agent Skills format, independent of
  any single agent harness.
- **Guardrails:** git hooks and CI checks that enforce the rules of each phase,
  for example that characterization tests stay untouched while restructuring.
- **Schemas:** fixed formats for the artifacts that connect the phases.
- **Evals:** example repositories with checkable expectations per phase. Every
  claim that a skill helps is measured against a run without it.
  [evals/](evals/README.md) shows how to reproduce a measurement.

## Decisions

Architecture decisions are recorded in [docs/adr/](docs/adr/).

## Contributing

Commits follow [Conventional Commits](docs/adr/0002-conventional-commits-enforced-by-hooks-and-ci.md).
Run `npm install` once (Node 22.12+, 24 or 26+). It installs the dev tools
and registers the git hooks: `pre-commit` runs Biome on staged files,
`commit-msg` rejects messages that break the rules. `npm test` runs the
tests, `npm run mutation` the mutation tests.

## License

[MIT](LICENSE)
