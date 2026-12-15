# Progress notes

Facts for later sessions that the code does not show.

- Frontend `src/hooks/useLoadTest.ts` converts Rust `{secs,nanos}` durations and snake_case into camelCase; when the Rust result shape changes, update `src/types/load-test.ts` and this mapper together.
- `.devnotes/` is git-ignored private notes of the author; `docs/TODO.md` is the authoritative plan.
- The user's working tree has an uncommitted change in `test.http`; do not commit it unless a task needs it.
- `npx eslint src` currently reports 2 errors in the unmodified code; fix only if a task touches those files.
