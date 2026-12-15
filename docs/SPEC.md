# PulseAPI

## Goal
A simple API client for developers who keep requests next to code: a desktop app and a CLI over plain `.http` files. This round: make the existing 1.0 correct (it has real bugs), turn it from a request sender into a small test runner (checks, captures, environments, CLI `run` for CI), and redesign the UI so it stops looking like a generic AI-generated dark dashboard. Finished = all items below work, tests pass, no known bug from "Current state" remains.

## Features

### File format (HTTP file)
- Round-trip is lossless: order of variables, groups, requests, headers is kept; group and request names are written exactly as the user typed them (no upper-casing); blank lines inside a body are kept; comment lines (`#`, `//`) inside a request are kept and re-emitted before the request line.
- Directives inside a request (see docs/adr/0001): `# expect: <target> <op> [value]`, `# capture: <name> = <source>`, `# @timeout <seconds>`, `# @no-redirect`. Timeout and redirect settings now persist.
- Checks: targets `status`, `time` (ms), `size` (bytes), `header.<name>`, `body`, `json.<path>` (dot path, `[n]` for array index, e.g. `json.data.items[0].id`). Ops `==`, `!=`, `<`, `<=`, `>`, `>=`, `contains`, `exists`, `!exists`. Values are numbers, `true`/`false`/`null`, or text (quotes optional).
- Captures: source is `json.<path>` or `header.<name>`; result stored as a run-time variable.
- Body from file: a body consisting of one line `< ./path` is read from that file (relative to the HTTP file) as raw bytes at send time.
- Variables: `{{name}}` with optional spaces `{{ name }}`; names may contain letters, digits, `_`, `-`, `.`. Values may reference other variables (resolved up to depth 5). Values containing `"` are saved safely. Unresolved variables stay as written and are reported (warning in GUI, error in CLI).
- Precedence, high to low: run-time (captured) > command-line `--var` > environment file > `@variables` in the HTTP file.
- Environment files (docs/adr/0002): `<stem>.env` default, `<stem>.<name>.env` named; `KEY=value`, `#` comments. Git-ignored.
- Creating a request works in an empty file and in a file whose first thing is a group banner (the unnamed group is created on demand).

### Execution
- Send never blocks the UI or other commands; the app mutex is not held during network I/O.
- Response model: status, headers (ordered list, duplicates kept, e.g. `Set-Cookie`), body (lossy UTF-8; binary flagged), `time_ms`, `size` in bytes.
- Load test: one shared HTTP client (connection reuse), success means a response with status < 400, concurrency validated (>= 1), progress events throttled, can be cancelled, result includes avg/min/max and p50/p95/p99, requests/sec over all completed responses.
- Run report (GUI Send and CLI run): response + per-check pass/fail with actual values + captured variables + unresolved variable names.
- curl: export a request as a curl command; import a pasted curl command into a new request (method, URL, headers, `-d`, `-u` as Basic, `--compressed` ignored, `-L` follow).

### CLI
- Existing: `pulseapi GET <url>`, `pulseapi <url> -X ...`, `pulseapi load-test ...` stay compatible. Load-test prints percentiles; `-c 0` is a clear error, not a panic.
- New: `pulseapi list <file.http>` (variables, groups, indexes, names, URLs) and `pulseapi run <file.http> [--name <text> | --index <n>] [--env <name>] [--var k=v]... [--fail-fast]`. Without a selector runs all requests in file order, sharing captures. Prints one line per request (status, time, PASS/FAIL), failed check details, and a summary. Exit code 1 if any request errors, any check fails, or (when a request has no checks) status >= 400.
- On Windows release builds the CLI prints to the parent console. A launch whose arguments are not a CLI command opens the GUI.
- README and the CLI usage doc describe the real commands.

### Desktop app
- Errors are visible: failed Send/Test shows the error in the response panel; a Send in flight shows state and can be cancelled (Send only needs "stop waiting" semantics: ignore the late result).
- No lost edits: pending edits are flushed when switching requests; updates do not reload the whole list; renaming updates the open request.
- Response is kept per request; switching requests shows that request's last response.
- Response panel: tabs Body / Headers / Checks, status coloured for every class, time, size, content type, copy body, pretty/raw, read-only highlighted body (CodeMirror), binary notice.
- Request editor: Checks tab (edit expect/capture rows), Auth tab (None / Bearer / Basic, writes the `Authorization` header), body type picks `Content-Type` if missing, body-from-file picker, Copy as curl, Import curl (paste dialog), Ctrl+Enter sends, load test is its own button with Cancel while running.
- Environment: selector listing discovered `<stem>*.env`; variables modal shows environment and run-time variables read-only with labels.
- External edits: the app notices the file changed on disk (checked every ~2 s) and reloads when no local edit is pending.
- Home: recent files (last 8, missing ones marked), Open, New file (save dialog creates an empty `.http`), drag a `.http` file onto the window.
- Redesign (see below).

### Redesign
Done through the impeccable skill: shape first, write `docs/DESIGN.md`, then implement. Starting direction, which impeccable may refine but not replace with the generic default: not the navy + #4f8cff blue + Swagger method colours; a warm ink-graphite ground, bone text, ONE signal accent used for Send and the active item, semantic status colours kept muted; method shown as mono text, not rainbow badges; a monospace face for URLs/headers/bodies and a distinctive non-Inter, non-system UI face, fonts bundled locally (offline desktop app); minimum text size 12px; real focus rings; designed empty/loading/error states; copy that is plain, no marketing slogans. Home and response panel get layouts of their own, not centred card and stacked `<pre>`.

## Out of scope
- Multipart/form-data and file upload fields (only body-from-file), cookies jar, OAuth flows, scripting, request history, cloud sync, collections import from Postman/OpenAPI, light theme, i18n.
- Dev/prod switcher beyond choosing among discovered env files.

## Technical decisions
- Tauri 1 + Rust + `reqwest` (blocking, run in `spawn_blocking`) stays; no rewrite. Shared engine in `domain/` used by CLI and GUI.
- `indexmap` (serde) for ordered headers/variables: needed for stable saves.
- File watching by polling mtime from the UI, no extra dependency.
- Tauri allowlist reduced to what the UI uses (dialog, and shell-open only if used), CSP set.
- Fonts via `@fontsource/*` packages (offline).

## Current state
Version 1.0.0 builds (`tsc`, `cargo check` ok), no tests. Known bugs, all in the plan: Send blocks the app and holds the file mutex; response time never shows (`duration` vs `time_ms`); saves reorder headers/variables and upper-case group names; blank lines in bodies lost; timeout/redirect not persisted; comments become headers/body; cannot create a request in an empty file; load test builds a client per request, counts 4xx/5xx as success, panics on `-c 0`, sleeps in workers, no cancel; binary bodies become empty, duplicate headers lost; CLI silent in Windows release, cannot run `.http` files, usage doc outdated; Send errors only go to the console; edits within 400 ms of switching requests are lost; version numbers disagree (package.json/tauri.conf 0.1.0, Cargo 1.0.0); `fs-all`/`http-all` allowed and CSP null.
