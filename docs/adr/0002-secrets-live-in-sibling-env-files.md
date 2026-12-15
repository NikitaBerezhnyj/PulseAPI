# Secrets live in sibling environment files

Environment variables come from `<name>.env` next to the HTTP file (`api.http` → `api.env`, `api.staging.env` for a named environment), in `KEY=value` lines, and are git-ignored. They override `@variables` of the HTTP file. They are never written into the HTTP file by the app.

Alternatives: an environments section inside the HTTP file (secrets would be committed) or app-global storage (not reproducible in CI, not shared by CLI and GUI). The cost: a second file the user must create; the UI shows environment variables read-only and labelled.
