# no-big-bang

Skillset for safe, behavior-preserving refactoring of legacy code with AI agents.
One skill per phase (0–6), human decision points in between. Phase names are not decided yet.
Rationale lives in docs/adr/. A method document follows later.

## Structure
- skills/      one folder per phase, each with SKILL.md (open Agent Skills format)
- guardrails/  git hooks, CI checks, ratchet baselines
- schemas/     assignment, findings, issue list, backlog
- evals/       scenarios and scripts; benchmarks across models and harnesses
- docs/adr/    architecture decisions (Nygard format)

## Rules
- The repository holds only what it ships, all in English: content, file and folder names, commits (ADR 1).
- No working notes in the repository: no planning, research drafts, naming discussions or German text.
- Skills stay harness-independent: nothing that works in only one agent.
- Guardrails are enforced mechanically (git hooks, CI), not just described.
- Every script has Vitest tests next to it and must turn red on a deliberate violation before it counts as done (ADR 8, ADR 10).
- DRY for knowledge: one authoritative place per fact. Tests spell out expectations as literals (ADR 10).
- Biome formats and lints; ES modules as `.mjs`, `node:` imports, exact pins (ADR 9).
- Keep skills short. Move knowledge needed only sometimes into reference files.
- Every statement in a skill ends its paragraph with a citation, e.g.
  `(Feathers 2004, ch. 13)`, or `(own decision)`. Full entries go in references.md (ADR 5).
- Never check in eval repos under GPL/LGPL (Trivia, JFreeChart). Fetch them by script into evals/repos/.
- Record larger decisions as an ADR in docs/adr/, not only in a commit.
- Never mix structural and behavioral changes in one commit.
- Never write the `## Theory` or `## Prediction` section of a pull request. The maintainer writes them, the agent asks (ADR 13, ADR 15):
  1. Before running tests, evals or mutation, ask for the prediction: the one result this change should move and the value the maintainer expects. A question or "all checks pass" is not a prediction; without a measurement it says "No measurement in this change."
  2. Run the checks and fill in the `Result:` line under the prediction with the measured value. Leave the prediction as written.
  3. Ask for the theory of the change before the maintainer has read the diff: what changes, why this way, what breaks if it is wrong.
  4. Point out language errors with the reason, and compare the theory with the diff: name every content gap. Never rewrite; the maintainer corrects or accepts the gap.
  5. Insert both texts verbatim, show the full pull request body, then open the pull request.

## Commits and branches
- Conventional Commits: `type(scope): subject`, imperative, max. 72 characters (ADR 2).
- Scopes: skills, guardrails, schemas, evals, adr, docs; nothing finer. Root files: no scope.
- Body only when the reason is not obvious: explain why. Footer: `Refs: ADR-0002`.
- A `refactor:` commit must not change eval expectations or schemas.
- Never push to main. Short-lived branch (`feat/…`, `fix/…`, `chore/…`, `docs/…`) plus pull request (ADR 3).
- Squash or rebase merges only; the PR title must follow Conventional Commits.
- No agent attribution: commit messages carry no `Co-Authored-By` or session trailer, pull request descriptions no session link and no "Generated with Claude Code" line.
- Breaking changes (e.g. a renamed schema field) use `!` and a `BREAKING CHANGE:` footer (ADR 4).

## Commands
- Tests: `npm test` (Vitest, scripts in .github/scripts/ and evals/scripts/)
- Mutation: `npm run mutation` (Stryker; baseline in .github/mutation-baseline.json, never lower it)
- Lint and format: `npm run lint`, fix with `npx biome check --write`
- Evals: `npm run fetch:gilded-rose`, then `npm run score:phase-4 -- evals/repos/gilded-rose` (ADR 11); end-to-end tests: `npm run test:e2e`
- Eval runs: `npm run eval:run -- --harness claude|codex --model <m> --skills none|<ref>` (ADR 12); needs `CLAUDE_CODE_OAUTH_TOKEN` or a codex login, never an API key
