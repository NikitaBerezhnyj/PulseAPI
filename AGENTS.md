# PulseAPI

Lightweight Postman alternative: a Tauri 2 desktop app (React + TypeScript UI, Rust core) and a curl-like CLI, both working on plain `.http` files that live in Git. Product details are in docs/SPEC.md, the plan in docs/TODO.md, discoveries in docs/PROGRESS.md, terms in docs/GLOSSARY.md, decisions in docs/adr/.

## Commands
- Install: `npm install`
- Run desktop app: `npm run tauri dev`
- Rust tests: `cargo test --manifest-path src-tauri/Cargo.toml`
- Frontend typecheck: `npx tsc --noEmit`
- Frontend build: `npm run build`
- Lint: `npm run lint`, format: `npm run format`
- User docs (Astro Starlight): `npm run dev` / `npm run build` inside `website/`
- App version: set only in `src-tauri/Cargo.toml`, then run a cargo command so `Cargo.lock` follows (CI builds with `--locked`)

## Layout
- `website/` — user documentation site; pages in `website/src/content/docs/`. Update them when CLI, file format or app behaviour changes.
- `src-tauri/src/domain/` — HTTP execution, load test, (planned) checks, env, runner. No Tauri types here, so the CLI and GUI share it.
- `src-tauri/src/parser/` — `.http` file parse and serialize.
- `src-tauri/src/api/` — Tauri commands and app state (GUI only).
- `src-tauri/src/cli/` — CLI argument parsing and output.
- `src/` — React UI: `screens/`, `components/`, `hooks/`, `api/` (Tauri invoke wrappers), `styles/` (CSS modules), `types/`.

## Conventions
- `main` is merged only by the user, or when the user asks. Work happens on `type/description` branches cut from `dev` and merged back into `dev`.
- Commits: Conventional Commits, subject line only, no body, no trailers, no AI attribution.
- No comments unless they explain a non-obvious why. No speculative code.
- Rust core logic must be unit-tested (parser, checks, env, stats, curl). Tests that need HTTP use a local `TcpListener`, never the internet.
- The `.http` file is the source of truth and must round-trip: parse then save must not reorder, rename or drop anything the user wrote.
- Tauri commands that do network work must be `async` and must not hold the `AppState` mutex while waiting on the network.
- Serialized shapes sent to the UI must match `src/types/*`; change both sides together.
- Frontend: plain CSS modules and the tokens in `src/styles/variables.css`; no UI framework. UI text is English.
- CLI: results to stdout, errors to stderr, exit code 0 only when everything passed.
