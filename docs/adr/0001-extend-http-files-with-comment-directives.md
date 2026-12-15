# Extend HTTP files with comment directives

Checks, captures and per-request settings are stored as comment lines (`# expect: status == 200`, `# capture: token = json.data.token`, `# @timeout 10`, `# @no-redirect`) inside the request, not in a sidecar file or a new syntax.

Alternatives: a separate `*.tests.json` (splits a request from its checks, breaks "one file in Git") or a scripting block like Postman/JetBrains (a whole language to build and secure). Comments keep the file valid for other tools such as VS Code REST Client, which ignore unknown comments, and keep diffs readable. The cost: PulseAPI must round-trip every other comment untouched.
