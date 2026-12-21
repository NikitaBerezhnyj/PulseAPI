# TODO

Read docs/SPEC.md, docs/GLOSSARY.md and docs/adr/ first. Rust test filters below match test module names, so name your test modules accordingly (`parser`, `variables`, `checks`, `env`, `runner`, `stats`, `curl`, `cli`).

## fix: http file round-trip

- [x] fix: keep order and names stable when saving http files
  - Do: add `indexmap` (with serde feature) and use it for `HttpFile.variables` and `HttpRequest.headers` so parse then save keeps order. Remove `to_uppercase()` on group names in `to_http_string`. Keep serialized JSON shapes for the UI unchanged (objects). Add `#[cfg(test)] mod parser` tests in `src-tauri/src/parser/http_file.rs` covering parse → `to_http_string` → parse round-trip with variables, a named group, ungrouped requests, multiple headers and a body, asserting order and names are identical. Use `test.http` content as one fixture string inside the test (do not read the file).
  - Done when: round-trip tests pass and a saved file differs from the input only in whitespace normalisation.
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml parser`
- [x] fix: preserve blank lines in bodies and comments in requests
  - Do: in `parse_single_request` keep blank lines that occur inside a body (only trailing blanks trimmed). Lines starting with `#` (not `###`) or `//` before or inside the header block of a request are comments: store them in a new `comments: Vec<String>` on `NamedRequest` and write them back before the request line; they must not become headers or body. A body line containing `:` when no headers precede must stay body once a blank line separated it. Add parser tests for each case.
  - Done when: a request with a multi-paragraph body and two comment lines survives a round-trip unchanged.
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml parser`
- [x] feat: persist timeout and redirect settings in http files
  - Do: parse `# @timeout <seconds>` and `# @no-redirect` into `HttpRequest.timeout` / `follow_redirects`; write them only when they differ from defaults (30 s, follow). Document in docs/GLOSSARY.md already (Directive). Tests in module `parser`.
  - Done when: a request with `# @timeout 5` and `# @no-redirect` round-trips and the parsed struct has timeout 5 s and follow_redirects false.
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml parser`
- [x] fix: variable syntax and quoting
  - Do: move variable handling into `src-tauri/src/parser/variables.rs` (module `variables`): `{{name}}` / `{{ name }}` with names of letters, digits, `_`, `-`, `.`; values may reference other variables (depth limit 5, cycle-safe); return the list of unresolved names alongside the result. `@name = value` values may be quoted; a value containing `"` must be written so it re-parses to the same value. Keep `HttpFile::apply_variables` working (it may call the new module). Unit tests for each rule.
  - Done when: all rules above are covered by passing tests and existing parser tests still pass.
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml variables`
- [x] fix: create requests in files without an ungrouped group
  - Do: `create_request(None, ..)` and `move_request(.., None)` must create the unnamed group on demand and place it first in `groups` (so it re-parses identically). Extract the "find or create ungrouped group" logic into a `HttpFile` method with unit tests (empty file, file starting with a group banner).
  - Done when: tests show creating a root request in an empty file and in a banner-first file works and round-trips.
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml parser`

## fix: non-blocking execution and response model

- [x] fix: run requests without blocking the app
  - Do: make `execute_request` an `async` command: clone the resolved request out of the `current_file` lock, drop the lock, run `execute` inside `tokio::task::spawn_blocking`. Same for any other command that waits on the network or disk for long. Add `tokio` features needed (`rt`, `macros`) if missing. No `println!` debug left in handlers (remove the one in `rename_group`).
  - Done when: it builds and no command holds the `AppState` mutex during network I/O (state this in docs/PROGRESS.md only if a surprise was found).
  - Check: `cargo check --manifest-path src-tauri/Cargo.toml`
- [x] fix: response model matches the UI
  - Do: change `HttpResponse` to serialize `time_ms` (number), `size` (bytes, from raw bytes), `headers` as an ordered list of `[name, value]` pairs with duplicates kept, `body` as lossy UTF-8 and `is_binary` (true when the bytes are not valid UTF-8). Update `executor.rs`, CLI printing and `src/types/http.ts`, and every frontend place that reads headers (`HttpResponseView.tsx`, `ResponseViewer.tsx`) so the response time and headers display. Add a `runner`-independent unit test in module `executor` using a local `TcpListener` that serves a response with two `Set-Cookie` headers.
  - Done when: the duplicate-header test passes and `tsc` is clean.
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml executor`
- [x] chore: tighten tauri config and align versions
  - Do: set version `1.0.0` in package.json and tauri.conf.json (Cargo.toml is already 1.0.0). In tauri.conf.json allowlist keep only what the UI uses (grep `@tauri-apps/api` imports: dialog; keep `shell.open` only if used), remove `fs` and `http`, and drop the matching `fs-all`/`http-all` features from Cargo.toml. Set a restrictive CSP (self, plus `ipc:`/`asset` needs of Tauri 1, inline styles for CodeMirror). Do not run the GUI; check the build only.
  - Done when: cargo and frontend build pass with the reduced config.
  - Check: `cargo check --manifest-path src-tauri/Cargo.toml`

## fix: load test accuracy

- [x] fix: load test statistics and execution
  - Do: in `domain/load_test.rs`: build one `reqwest::blocking::Client` shared by all workers (extract client building from `executor.rs` so both use it, `execute_with_client`); success = got a response with status < 400, other statuses and errors counted as failed (status codes map still records every status); rps = completed / total time; add p50/p95/p99 computed by a pure function `summarize(durations)` (module `stats`, unit tests: empty, one, many, nearest-rank); validate `concurrent >= 1` and `total_requests >= 1` returning an error instead of panicking; remove the 10 ms sleep from the worker callback and throttle progress emission to at most one per 50 ms plus a final one; add an `Arc<AtomicBool>` cancel flag checked before each request. Result gets `p50_response_time`, `p95_response_time`, `p99_response_time`, `cancelled`. Update `execute_load_test` to return `Result`, add a `cancel_load_test` command and register it, and update CLI output (percentiles, validation error) and the types and mapper (`src/types/load-test.ts`, `useLoadTest.ts`, `LoadTestResponseView.tsx` to show p50/p95/p99).
  - Done when: stats tests pass, `-c 0` exits with an error message, tsc clean.
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml stats`
- [x] test: load test against a local server
  - Do: add a test in module `load_test` that starts a `TcpListener` thread answering 200 for most requests and 500 for some, runs `run_load_test` with concurrency 4, and asserts counts, status code map and that cancellation stops early.
  - Done when: the test passes reliably (no sleeps longer than 1 s, no internet).
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml load_test`

## feat: checks, captures and environments

- [x] feat: parse and evaluate response checks
  - Do: new `domain/checks.rs` (module `checks`): `Check { target, op, value }` per SPEC, `parse_check(&str)`, `evaluate(&Check, &HttpResponse) -> CheckResult { passed, actual, message }` including `json.<path>` with `[n]` indexes, `header.<name>` case-insensitive, numeric vs text comparison rules (numeric when both parse). Add `expects: Vec<String>` is not needed: store parsed `checks: Vec<Check>` on `NamedRequest`; the file parser reads `# expect: ...` lines and writes them back in original text form (keep the raw line so round-trip is exact). Tests for every target and op and for parse errors (a malformed expect line is kept as a plain comment and reported, not lost).
  - Done when: checks tests pass and parser round-trip tests still pass.
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml checks`
- [x] feat: parse and apply captures
  - Do: `# capture: name = json.path` / `header.name` parsed like checks into `captures: Vec<Capture>` on `NamedRequest` (raw line kept for round-trip); function `apply_captures(&[Capture], &HttpResponse) -> Vec<(String,String)>` in `domain/checks.rs` (JSON scalars to text, objects/arrays to compact JSON, missing value = no capture and a warning). Tests.
  - Done when: capture tests pass.
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml checks`
- [x] feat: environment files and variable precedence
  - Do: new `parser/env.rs` (module `env`): `discover(http_path) -> Vec<String>` names of `<stem>.env` ("default") and `<stem>.<name>.env`; `load(http_path, name: Option<&str>) -> IndexMap<String,String>` parsing `KEY=value` lines, `#` comments, optional quotes; tests using `std::env::temp_dir()` files. A `VariableScope` type (in `parser/variables.rs`) layering runtime > cli > env > file variables and resolving requests with it; test precedence.
  - Done when: env and variables tests pass.
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml env`
- [x] feat: shared request runner
  - Do: new `domain/runner.rs` (module `runner`): `run_request(named, &mut VariableScope, &Client) -> RunReport { response or error, checks: Vec<CheckResult>, captured: Vec<(String,String)>, unresolved: Vec<String> }` which resolves variables, reads a body-from-file (`< ./path`, relative to the HTTP file directory; the path comes from a `base_dir` argument), executes, evaluates checks, stores captures in the scope. `execute_request` GUI command returns the report (camelCase-compatible with new `src/types/run.ts`) and keeps run-time variables in `AppState` (cleared when another file is loaded); add `get_runtime_variables` and `set_environment(name: Option<String>)` / `get_environments` commands. The UI keeps working: `useRequests.execute` returns the response part for now. Tests with a local `TcpListener`: capture in request 1 used in request 2, a failing check, an unresolved variable, a body-from-file.
  - Done when: runner tests pass, tsc clean.
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml runner`

## feat: cli run and list

- [x] feat: cli list command
  - Do: `pulseapi list <file.http>` prints variables, then groups with 0-based global indexes, request names, methods and URLs. Wire in `cli/commands.rs` (`CliMode::List`), implement in `cli/runner.rs`. Parsing of the subcommand gets unit tests (module `cli`): `list x.http`, existing method and curl-like forms still detected.
  - Done when: cli tests pass.
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml cli`
- [x] feat: cli run command
  - Do: `pulseapi run <file.http> [--name <text>] [--index <n>] [--env <name>] [--var k=v]... [--fail-fast]` using `domain/runner.rs` with environment from `parser/env.rs`. Output per request: `PASS|FAIL  METHOD name  status  time`, then each failed check with expected/actual, then a summary line; unresolved variables are an error for that request. Exit codes per SPEC. `--name` is a case-insensitive substring and must match exactly one request, otherwise error listing the candidates. Add an integration-style test (module `cli`) that runs the command logic against a `TcpListener` server with a passing and a failing check and asserts the returned exit code (make the run function return the code instead of calling `process::exit` inside).
  - Done when: the tests pass.
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml cli`
- [x] fix: cli behaviour on Windows and launch arguments
  - Do: in `main.rs` on Windows release builds call `AttachConsole(ATTACH_PARENT_PROCESS)` through a small `extern "system"` declaration under `#[cfg(windows)]` (no new crate) before running the CLI, so output reaches the terminal. `try_run_cli` must treat arguments as CLI only if the first argument is a known subcommand (`run`, `list`, `load-test`), an HTTP method, a URL starting with `http://`/`https://`, or `--help`/`-h`; anything else (for example a path to a `.http` file passed by the OS) starts the GUI. Add unit tests for the decision function (module `cli`). Update the help text with `run`/`list`.
  - Done when: tests pass and the build compiles for the host.
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml cli`
- [x] docs: describe the real cli and file format
  - Do: rewrite the CLI section of README.md for `run`, `list`, `load-test`, curl-like forms; add a "File format" section documenting directives, variables, env files, precedence and body-from-file with one example `.http`; add a CI example (`pulseapi run api.http --env ci`). Replace `.devnotes` references; do not edit `.devnotes`. Add a sample `examples/demo.http` using httpbin and checks.
  - Done when: README commands match the implemented flags.

## feat: curl import and export

- [x] feat: convert requests to and from curl
  - Do: new `domain/curl.rs` (module `curl`): `to_curl(&HttpRequest) -> String` (POSIX quoting, `-X`, `-H`, `-d`, `-L` or `--max-redirs`-free default, `-m` timeout) and `from_curl(&str) -> Result<HttpRequest,String>` handling line continuations `\`, single/double quotes, `-X/--request`, `-H/--header`, `-d/--data/--data-raw/--data-binary`, `-u user:pass` (as Basic Authorization header), `-L`, `--compressed`/`-s`/`-k` ignored, and implicit POST when data is given. Round-trip tests. Commands `request_to_curl(request_id)` and `import_curl(command, group_id: Option<Uuid>, name: String) -> Uuid` that creates the request (reuses create + update logic) and autosaves.
  - Done when: curl tests pass.
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml curl`

## feat: recent files and external changes

- [x] feat: recent files list and new file command
  - Do: `api/recent.rs` stores up to 8 recent paths (most recent first, deduplicated, backwards-compatible with the old single `last_path` JSON). Commands: `get_recent_files() -> Vec<{path, exists}>`, `remove_recent_file(path)`, `create_http_file(path)` (creates an empty file if absent, loads it, adds to recent). Keep `restore_recent_file` and `clear_recent_file` behaviour (restore opens the newest existing). Put the pure list logic (push, dedupe, cap, migrate) in a function with unit tests (module `recent`).
  - Done when: recent tests pass.
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml recent`
- [x] feat: detect external file changes
  - Do: store the file mtime in `AppState` at load and after every save; command `check_file_changed() -> bool` (true when mtime differs); command `reload_file()` re-parses the file from disk keeping the path, and variables/environment selection. Autosave must not report its own write as external. Unit-test the comparison helper (module `recent` or `watch`).
  - Done when: it builds and the helper test passes.
  - Check: `cargo test --manifest-path src-tauri/Cargo.toml recent`

## fix: editor and response state

- [x] fix: do not lose edits and keep the open request fresh
  - Do: `RequestEditor` flushes a pending debounced save (calls onChange with the latest draft) when `request.id` changes and on unmount, instead of cancelling it. `useRequests.update` updates local state for that request instead of reloading all groups; rename updates the open request in Workspace (`activeRequest` is derived from the id and the current groups, not a stale copy). Remove the `setTimeout(100)` hack in Home only if safe.
  - Done when: type check passes; describe in the commit how the flush works.
  - Check: `npx tsc --noEmit`
- [x] fix: show send errors and in-flight state
  - Do: Workspace keeps `responses` per request id (`Map<string, ResponseData | ErrorState>`); a failed Send stores `{type:"error", message}` shown in the response panel (visible, not console only). While a Send is in flight show a busy state on the button and a Cancel that ignores the late result. Switching requests shows that request's last response (or the empty state). Add `src/types/response.ts` union member for errors. Make Loading and Error screens of Workspace minimal but styled with existing tokens (a proper design comes later).
  - Done when: type check and build pass.
  - Check: `npm run build`

## feat: response panel

- [x] feat: tabbed response panel with highlighted body
  - Do: rebuild `ResponseViewer`/`HttpResponseView`: tabs Body / Headers / Checks (Checks tab lists each check pass/fail with actual value, captured variables, unresolved variable warnings from the run report; tab hidden if the request has none). Body: read-only CodeMirror with language by content type (json, xml, plain), Pretty/Raw toggle, Copy button, binary notice when `is_binary`. Status colour for every class (2xx, 3xx, 4xx, 5xx, other) via CSS classes, not a list of exact codes. Header strip shows status, time (`formatDuration`), size (`formatSize`), content type. Wire the run report from `execute_request` into this panel (change `useRequests.execute` to return the report). Keep the panel position as is; layout comes with the redesign.
  - Done when: build passes and the Checks tab renders data from a report object.
  - Check: `npm run build`

## feat: request editor tools

- [x] feat: checks and captures editor
  - Do: a `Checks` tab in `RequestConfigPanel` with rows for expect (target select, op select, value input) and capture (name, source) editing; changes are written to the request as the raw directive lines through `update_request` (extend the `HttpRequest` JSON with `checks`/`captures` raw line arrays as the backend defines them; adjust `src/types/http.ts` and `update_request` accordingly). A malformed line is shown as an error row, not dropped.
  - Done when: build passes and edits persist to the file via the existing autosave.
  - Check: `npm run build`
- [x] feat: auth tab and body helpers
  - Do: `Auth` tab: None / Bearer token / Basic (user, password) that reads and writes the `Authorization` header (detect existing header on open, `VariableInput` for values). When the body type is JSON/XML and no `Content-Type` header exists, add the matching one. A "Body from file" control (dialog open, stores `< ./relative/path` relative to the HTTP file; backend command `relative_path(path)` may be added) in `BodySection`.
  - Done when: build passes.
  - Check: `npm run build`
- [x] feat: copy as curl and import curl
  - Do: `Copy as curl` button in the request header (uses `request_to_curl`, writes to the clipboard, small confirmation); `Import curl` entry next to "new request" in the sidebar opening a small modal with a textarea, calling `import_curl`, then selecting the new request. API wrappers in `src/api/`.
  - Done when: build passes.
  - Check: `npm run build`
- [x] feat: shortcuts, separate load test button and cancel
  - Do: Ctrl+Enter sends the active request; the "Test" action leaves the Send dropdown and becomes its own button that opens/uses the load test config, shows progress and a Cancel button (`cancel_load_test`) while running; the Workspace load-test config stays app-wide but is visible on the button tooltip. Remove the Send/Test `DropdownButton` if unused afterwards (delete the dead component and CSS). `useHotKey` handles the combos.
  - Done when: build passes and no unused component remains.
  - Check: `npm run build`

## feat: home and environment ui

- [x] feat: home screen with recent files, new file and drop
  - Do: Home lists recent files (`get_recent_files`), missing ones marked and removable, Open and New file (save dialog → `create_http_file`), and accepts a dropped `.http` file (Tauri file-drop event). Remove the random slogan system (`constants/subtitles.ts`, `utils/randomSubtitle.ts`) and the random URL placeholder (`utils/randomUrl.ts`, `constants/urls.ts`) if unused; use a fixed neutral placeholder. Home layout is functional now; styling comes with the redesign.
  - Done when: build passes.
  - Check: `npm run build`
- [x] feat: environment selector and variables view
  - Do: environment select in the workspace header or sidebar footer listing `get_environments` ("none", default, named), calling `set_environment`; `VariablesModal` shows three sections: file variables (editable as today), environment variables (read-only, labelled), run-time variables (read-only, with a clear button command `clear_runtime_variables`). `VariableInput` highlights unresolved names using the merged variable list.
  - Done when: build passes.
  - Check: `npm run build`
- [x] feat: reload when the file changes on disk
  - Do: poll `check_file_changed` every 2 s while the workspace is open; when true and there is no pending edit (RequestEditor exposes a dirty flag or the debounce is idle) call `reload_file` and refresh requests, variables, environments; if an edit is pending, show a small "File changed on disk — Reload" notice instead.
  - Done when: build passes.
  - Check: `npm run build`

## feat: visual redesign

Every task here starts by loading the `impeccable` skill (and `antialgorithm` for open choices). Read docs/SPEC.md "Redesign" for the constraints.

- [ ] docs: define the design direction and tokens
  - Do: use impeccable (shape/teach flow, non-interactive: decide yourself, do not ask) to write `docs/DESIGN.md`: concept, palette with named roles (ground, raised, text, muted, accent, success, warning, error and method treatment), typography (two bundled faces via `@fontsource/*`, scale with a 12px minimum), spacing, radius, motion, component rules (buttons: one primary, rest quiet; inputs; tabs; status strip), and the layout decisions for workspace, response panel and Home. Then rewrite `src/styles/variables.css` with the new tokens (remove `--font-size-sm: 8px` and the Swagger method colours), import fonts in `main.tsx`, and make `App.css` global styles neutral (no global blue `button`). The app must still build; screens are restyled in the next tasks.
  - Done when: DESIGN.md exists, tokens replaced, build passes.
  - Check: `npm run build`
- [ ] style: workspace shell, sidebar and request editor
  - Do: restyle `Sidebar`, `RequestList`/`GroupItem`/`RequestItem`, `RequestEditor`, `RequestConfigPanel`, editors, `VariableInput`, `KeyValueEditor`, `DropdownButton` per DESIGN.md. Method as mono text with restrained tint, one accent for Send and active item, real focus rings (remove `outline: none` without replacement), hover/active/disabled states, drag-and-drop ghosts. Replace the empty states with designed ones. Use impeccable's critique/polish on the result.
  - Done when: build passes; no hard-coded colours outside tokens (grep the CSS).
  - Check: `npm run build`
- [ ] style: response panel and load test results
  - Do: restyle the response panel and tabs, status strip, Checks list, CodeMirror theme (replace one-dark with a theme made from the tokens), and `LoadTestResponseView` (a proper results layout: key numbers, percentile row, status code bars, errors). Reconsider the panel placement (side-by-side option or a toggle between bottom and right) if DESIGN.md calls for it.
  - Done when: build passes.
  - Check: `npm run build`
- [ ] style: home screen, modals and system states
  - Do: redesign Home (recent files as the main content, not a centred card with a button), modals (Variables, Load test, Import curl), Loading and Error screens, toasts/notices (file changed, copy confirmation), scrollbars. Apply impeccable's audit for accessibility (contrast, focus order, hit sizes, reduced motion) and fix findings.
  - Done when: build passes and `npm run lint` reports no new errors in changed files.
  - Check: `npm run build`
