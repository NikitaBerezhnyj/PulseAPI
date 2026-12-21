# Progress notes

Facts for later sessions that the code does not show.

- Frontend `src/hooks/useLoadTest.ts` converts Rust `{secs,nanos}` durations and snake_case into camelCase; when the Rust result shape changes, update `src/types/load-test.ts` and this mapper together.
- `.devnotes/` is git-ignored private notes of the author; `docs/TODO.md` is the authoritative plan.
- The user's working tree has an uncommitted change in `test.http`; do not commit it unless a task needs it.
- `npx eslint src` currently reports 2 errors in the unmodified code; fix only if a task touches those files.

- Windows: with tauri features `["dialog-open"]` only, `cargo test` binaries crash with STATUS_ACCESS_VIOLATION (0xc0000005). Keeping the `shell-open` Cargo feature fixes it; the tauri.conf.json allowlist still has no `shell`, so it is disabled at runtime. Do not remove the feature.
