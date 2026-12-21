# Progress notes

Facts for later sessions that the code does not show.

- Frontend `src/hooks/useLoadTest.ts` converts Rust `{secs,nanos}` durations and snake_case into camelCase; when the Rust result shape changes, update `src/types/load-test.ts` and this mapper together.
- `.devnotes/` is git-ignored private notes of the author; `docs/TODO.md` is the authoritative plan.
- The user's working tree has an uncommitted change in `test.http`; do not commit it unless a task needs it.
- `npx eslint src` currently reports 2 errors in the unmodified code; fix only if a task touches those files.

- Windows: with tauri features `["dialog-open"]` only, `cargo test` binaries crash with STATUS_ACCESS_VIOLATION (0xc0000005). Keeping the `shell-open` Cargo feature fixes it; the tauri.conf.json allowlist still has no `shell`, so it is disabled at runtime. Do not remove the feature.
- tauri-build rejects the `shell-open` cargo feature unless the allowlist enables `shell.open`; tauri.conf.json sets `"open": "^$"` (regex that matches nothing) so the feature compiles but no URL can be opened. Removing either side breaks `cargo test` (build error or STATUS_ACCESS_VIOLATION).
- Load test: success means status < 400; failed includes 4xx/5xx and transport errors, `errors` lists only transport errors. `cancel_load_test` sets a flag stored in `AppState.load_test_cancel`; the UI has `cancelLoadTest()` in `src/api/load-test.api.ts` but no button yet.
- Checks: `NamedRequest.checks` keeps each valid `# expect:` line verbatim in `Check.raw` and writes them after comments, before `@timeout`/`@no-redirect`; malformed lines stay in `comments` and are listed in `check_errors`. `src/types/http.ts` does not know `checks`/`check_errors` yet.
- Captures: `NamedRequest.captures` raw lines are written after checks; malformed `# capture:` lines go to `comments` and `check_errors`. `apply_captures` prints a missing value warning to stderr and returns no pair for it.
- Env files: `env::load` returns an empty map for a missing file; name `"default"` equals `None`. Values accept `"..."` (variables escapes) or `'...'`. `VariableScope` (parser/variables.rs) is not wired into the GUI/CLI yet.
- Runner: `run_request` reads body-from-file lossily as UTF-8 (HttpRequest.body is a String); `execute_request` returns `RunReport`, `useRequests.execute` throws on `report.error` and otherwise returns the whole report (the response panel reads checks/captured/unresolved from it). Env/runtime variables live in `AppState` and reset on file load.
- Checks editor: `update_request` takes `checks`/`captures` raw line arrays besides `request`; the backend re-parses them (`NamedRequest::set_directives`), valid lines become checks/captures, malformed ones are kept as `# expect:`/`# capture:` comments. Frontend `IHttpRequest.checks/captures` hold `{raw}`; after a local edit malformed lines live in those arrays, after a reload they come back in `comments` (`src/utils/checks.ts` `directiveLines` merges both).
- Auth section: Basic is stored as base64 of the literal `user:password` text, so `{{var}}` in Basic user/password is NOT substituted at send time (Bearer values are). HeadersSection re-syncs from `request.headers` when changed externally (auth, content-type), keeping disabled rows.
- Params tab: `parseUrlParams` returns nothing for URLs with `{{var}}` (`new URL` throws), and adding a param there replaces the existing query. Not fixed yet.
