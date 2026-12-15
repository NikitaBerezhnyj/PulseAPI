# Glossary

**HTTP file** — a `.http` text file holding variables, groups and requests. The only project format; it is meant to be committed to Git.

**Request** — one named HTTP call stored in an HTTP file: method, URL, headers, body, plus its directives.

**Group** — a named set of requests, written in the file as a banner. Requests before the first banner belong to the unnamed (ungrouped) group.

**Variable** — a named text value used as `{{name}}` in a request. Defined in the HTTP file, an environment file, on the command line, or captured at run time.

**Environment file** — a sibling `.env` file next to the HTTP file with variables that must not be committed (secrets, per-machine hosts). Overrides variables of the HTTP file.

**Directive** — a comment line inside a request that PulseAPI understands: `# expect:`, `# capture:`, `# @timeout`, `# @no-redirect`. Any other comment line is a plain comment and is kept as written.

**Check** — an `# expect:` directive: one condition on the response (status, time, header, body, JSON value). A request passes when all its checks pass.

**Capture** — a `# capture:` directive: copies a value from the response into a run-time variable for later requests.

**Run-time variable** — a variable created by a capture. Lives only for the current app session or CLI run and is never written to a file.

**Run** — executing one or more requests from an HTTP file with their checks and captures (CLI `run`, GUI Send).

**Load test** — sending one request many times, with some concurrency, to measure latency and throughput. Separate from a Run: it ignores checks and captures.
