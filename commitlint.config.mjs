// Commit message rules (ADR 2). CI uses the same file.
// Scopes are the top-level folders only. Root files take no scope.
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'header-max-length': [2, 'always', 72],
    'scope-enum': [2, 'always', ['skills', 'guardrails', 'schemas', 'evals', 'adr', 'docs']],
  },
};
