# PulseAPI

<p align="center">
  <img src="./assets/icon/icon.png" alt="App logo" width="200"/>
</p>

**PulseAPI** is an API testing tool that works with HTTP files, allowing you to store requests directly in Git and reuse them across your team.

The main idea is simple: **API tests should live alongside your code**.

## Features

- Execute HTTP requests (GET, POST, PUT, PATCH, DELETE, etc.)
- HTTP file support (Git-friendly workflow)
- Load testing
- CLI in a `curl`-like style
- Desktop UI (React + Tauri)
- Variables support
- Request grouping

## Technologies

- React + TypeScript — UI
- Tauri — desktop shell
- Rust — backend / core logic

## Running the App

### UI (Desktop)

1. Install dependencies:

```bash
npm install
```

2. Run in development:

```bash
npm run tauri dev
```

3. Build the app:

```bash
npm run tauri build
```

### CLI

`pulseapi` is the same binary as the desktop app. Called with a CLI command it prints to the console and exits; otherwise it opens the GUI. Results go to stdout, errors to stderr.

**Run a `.http` file** (exit code 1 if a request errors, a check fails, or a request without checks returns status >= 400):

```bash
pulseapi run api.http
pulseapi run api.http --name "Create user" --env staging
pulseapi run api.http --index 2 --var token=abc --fail-fast
```

| Option            | Description                                                     |
| ----------------- | --------------------------------------------------------------- |
| `--name <text>`   | Run the request with this name (conflicts with `--index`)       |
| `--index <n>`     | Run the request with this index, as shown by `list`             |
| `--env <name>`    | Use the environment file `<stem>.<name>.env`                    |
| `--var k=v`       | Set a variable (repeatable)                                     |
| `--fail-fast`     | Stop after the first failed request                             |

Without `--name` or `--index` all requests run in file order and share captured values. Each request prints one line (`PASS`/`FAIL`, method, name, status, time), failed checks show expected and actual values, and the last line is a summary.

**List the requests of a file** (variables, groups, indexes, names, URLs):

```bash
pulseapi list api.http
```

**Single request, native syntax:**

```bash
pulseapi GET https://httpbin.org/get
pulseapi POST https://httpbin.org/post -H "Content-Type: application/json" -d '{"key":"value"}' -p
```

**Single request, curl-like syntax:**

```bash
pulseapi https://httpbin.org/get
pulseapi https://httpbin.org/post -X POST -d '{"key":"value"}'
```

**Load test:**

```bash
pulseapi load-test GET https://httpbin.org/get -n 500 -c 20 -t 30
```

**Request options** (native and curl-like forms):

| Option                  | Description                                 |
| ----------------------- | ------------------------------------------- |
| `-X, --request <M>`     | Method (curl-like form only, default: GET)  |
| `-H, --header`          | Request header (can be used multiple times) |
| `-d, --data`            | Request body                                |
| `-b, --body-only`       | Output response body only                   |
| `-p, --pretty`          | Pretty-print JSON response                  |
| `-i, --include-headers` | Include response headers in output          |
| `--timeout <sec>`       | Request timeout (default: 30)               |
| `--no-redirects`        | Disable following redirects                 |

**Load test options** (`-H`, `-d`, `--timeout`, `--no-redirects` work as above):

| Option                 | Description                               |
| ---------------------- | ----------------------------------------- |
| `-n, --requests <N>`   | Number of requests (default: 100)         |
| `-c, --concurrent <N>` | Number of concurrent workers (default: 1) |
| `-t, --duration <sec>` | Maximum test duration                     |

### CI

`run` fails the build when something is wrong, so it can be used as a test step. Keep secrets in a git-ignored env file or pass them with `--var`:

```yaml
- name: API tests
  run: pulseapi run api.http --env ci --var token=${{ secrets.API_TOKEN }}
```

## File format

Requests live in plain `.http` files. The file is the source of truth: saving from the app keeps the order and text of everything you wrote.

```http
@baseUrl = "https://httpbin.org"

### ==================================
### ============= Users =============
### ==================================
### Create user
# expect: status == 200
# expect: json.json.name == pulse
# capture: echo = json.json.name
# @timeout 10
POST {{baseUrl}}/post
Content-Type: application/json

{ "name": "pulse" }

### Upload payload from a file
POST {{baseUrl}}/post
Content-Type: application/json

< ./payload.json
```

- **Requests** start with `### <name>`, followed by the request line, headers, a blank line and the body.
- **Groups** are banners: three `###` lines with `====` around the group name, as in the example.
- **Comments** are lines starting with `#` or `//` before the request line and are kept.
- **Body from file**: a body that is a single line `< ./path` is read from that file, relative to the `.http` file, when the request is sent.

### Directives

Written before the request line:

| Directive                       | Meaning                                              |
| ------------------------------- | ---------------------------------------------------- |
| `# expect: <target> <op> [value]` | Check on the response                              |
| `# capture: <name> = <source>`  | Store a response value in a run-time variable        |
| `# @timeout <seconds>`          | Timeout for this request                             |
| `# @no-redirect`                | Do not follow redirects                              |

Check targets: `status`, `time` (ms), `size` (bytes), `header.<name>`, `body`, `json.<path>` (dot path, `[n]` for arrays, e.g. `json.data.items[0].id`).
Operators: `==`, `!=`, `<`, `<=`, `>`, `>=`, `contains`, `exists`, `!exists`.
Values are numbers, `true`, `false`, `null` or text (quotes optional).
Capture sources: `json.<path>` or `header.<name>`.

### Variables

Declare variables at the top of the file as `@name = "value"`, use them as `{{name}}` (spaces allowed, `{{ name }}`). Names may contain letters, digits, `_`, `-` and `.`. Values can refer to other variables (up to 5 levels). An unresolved variable stays as written and makes `run` fail.

### Environment files

Next to `api.http`, `api.env` is the default environment and `api.<name>.env` is selected with `--env <name>` (or in the app). They contain `KEY=value` lines and `#` comments, and should be git-ignored because they hold secrets.

```
# api.ci.env
baseUrl=https://staging.example.com
token=secret
```

### Precedence

From highest to lowest: captured (run-time) values, `--var`, environment file, `@variables` in the `.http` file.

A complete sample is in [examples/demo.http](examples/demo.http): `pulseapi run examples/demo.http`.

### License & Community Guidelines

- [GNU GPL v3 License](LICENSE) — project license
- [Code of Conduct](CODE_OF_CONDUCT.md) — expected behavior
- [Contributing Guide](CONTRIBUTING.md) — how to contribute
- [Security Policy](SECURITY.md) — reporting vulnerabilities
