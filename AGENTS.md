# Development and verification

Treat the current repository and user-requested scope as authoritative; inspect existing implementation/tests, README and package scripts before changes. Avoid unrelated changes. Ask only for a material blocker or an irreversible/external action outside the requested scope.

## Acceptance and evidence
- Reproduce reported defects using synthetic fixtures where possible; add a focused regression test that fails before the fix and passes afterwards. Never test destructive operations on a real Roam graph.
- Run the existing `npm run check` (typecheck, ESLint, Vitest, webpack). Use `npm ci` with the checked-in lockfile. If a check fails, diagnose, fix only causes within scope, and rerun relevant checks plus the complete gate. Do not waive a failure or claim checks passed without output.
- For UI changes verify the actual interaction with a safe test graph or browser harness where available: open/close in Inbox and TODO pages, editable blocks, input focus and shortcuts, month navigation without scheduling, limit 0 means all eligible TODOs, and relevant undo/delete/reference safeguards. Check affected contexts, existing settings and data; synthetic/browser tests are not proof of live Roam behavior.
- For release packaging, confirm exact version, manifest/README consistency where applicable, required artifacts and no secrets/debug files. Verify archive contents and installation path; distinguish prepared, built, tested, released and installed. Never claim native/live verification from a build alone.
- Keep existing data, UID/children/refs, settings and undo behavior intact. Do not globally rewrite tags, delete graph data, change licensing, bump release versions, publish, merge or deploy without explicit scope.
- Report actual checks and failures, unverified interaction/device behavior, and relevant decisions. Keep changes isolated in a branch until review; no automatic merge or release.
