// Commit message rules (ADR 2). CI uses the same file.
//
// Scopes follow the top-level folder. Skills may name a single skill,
// e.g. `skills/phase-4`. Root files take no scope.
const SCOPE = /^(skills(\/[a-z0-9]+(-[a-z0-9]+)*)?|guardrails|schemas|evals|adr|docs)$/;

export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [
    {
      rules: {
        'scope-pattern': ({ scope }) => [
          !scope || SCOPE.test(scope),
          `scope must be one of skills, skills/<name>, guardrails, schemas, evals, adr, docs; got "${scope}"`,
        ],
      },
    },
  ],
  rules: {
    'header-max-length': [2, 'always', 72],
    // Replaced by scope-pattern: scope-enum splits "skills/phase-4" at the slash.
    'scope-enum': [0],
    'scope-pattern': [2, 'always'],
  },
};
