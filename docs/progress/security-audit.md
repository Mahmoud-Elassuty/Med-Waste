# Dependency security audit

## Done

- Ran `npm audit` and `npm audit --omit=dev` on 2026-11-22. Both reported zero vulnerabilities.
- The full audit JSON reported 0 info, 0 low, 0 moderate, 0 high, and 0 critical findings across 601 dependencies (165 production dependencies).
- The production-only audit reported zero findings. No vulnerable packages or dependency paths are present in the current audit result.
- No dependency updates were needed or applied. Since there are no current findings, there are no non-breaking fixes or other remediation options to recommend.
- Ran `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`; all passed. Tests: 13 files, 62 tests.

## In progress

- None.

## Blocked

- None.

## Approximate

- The earlier `npm install` report of 4 findings (1 moderate, 1 high, 2 critical) could not be reproduced against the current dependency tree. The audit commands now return zero findings, so package names, severities, dependency paths, production reachability, and safe-fix availability for that earlier report cannot be established from the current state.
- The first test and build attempts failed because sandboxed esbuild could not spawn (`EPERM`). Rerunning with the required process permissions succeeded; this was an execution restriction, not a code failure.

## Next

- If the four findings recur, capture the corresponding audit output and dependency lockfile state so each advisory can be traced and evaluated for a semver-safe fix.
