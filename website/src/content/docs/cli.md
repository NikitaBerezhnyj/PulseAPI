---
title: Command line
description: Run .http files, send single requests and load test from a terminal.
---

Results go to stdout and errors to stderr. `pulseapi --help` prints a summary.

## Run a file

```bash
pulseapi run api.http
pulseapi run api.http --env staging --var token=abc
pulseapi run api.http --name "create user"
```

All requests run in file order and share captured values. Each prints one line, a failed check shows what was expected and what came back, and the last line counts the failures.

```text
PASS  POST Create user  200  7ms
FAIL  GET Broken  200  1ms
  expected: status == 201
  actual:   200
1 of 2 requests failed
```

The exit code is 1 if a request errors, a check fails, a variable is unresolved, or a request without checks returns status 400 or higher. In PowerShell on Windows, [pipe the output](../ci/#windows-runners) or the output and exit code are lost.

| Option | Description |
| --- | --- |
| `--name <text>` | Run the one request whose name contains this text, ignoring case |
| `--index <n>` | Run the request with this number from `list`, counted from 0 |
| `--env <name>` | Use [`<file>.<name>.env`](../variables/#environment-files) |
| `--var name=value` | Set a variable, can be repeated |
| `--fail-fast` | Stop at the first failure |

## List a file

```bash
pulseapi list api.http
```

Prints the variables, then each group with the number, name, method and URL of its requests.

## Send a single request

```bash
pulseapi GET https://httpbin.org/get
pulseapi https://httpbin.org/post -X POST -d '{"key":"value"}' -p
```

The exit code does not depend on the status here: a `404` still exits with 0. Use `run` with a check when the status matters.

| Option | Description |
| --- | --- |
| `-X, --request <method>` | Method, when the command starts with the URL |
| `-H, --header <header>` | Request header, can be repeated |
| `-d, --data <body>` | Request body |
| `-b, --body-only` | Print only the response body |
| `-p, --pretty` | Format a JSON response |
| `-i, --include-headers` | Print response headers |
| `--timeout <seconds>` | Timeout, 30 by default |
| `--no-redirects` | Do not follow redirects |

## Load test

```bash
pulseapi load-test GET https://httpbin.org/get -n 500 -c 20 -t 30
```

The report shows how many requests succeeded, requests per second, response times with percentiles and a count of each status code.

| Option | Description |
| --- | --- |
| `-n, --requests <n>` | Number of requests, 100 by default |
| `-c, --concurrent <n>` | Requests in flight at once, 1 by default |
| `-t, --duration <seconds>` | Stop after this time |

`-H`, `-d`, `--timeout` and `--no-redirects` work as above.
