---
title: Variables and environments
description: Reuse values and switch between local, staging and other setups.
---

## Variables

Declare a variable at the top of the file and use it in the URL, headers or body.

```http
@baseUrl = "http://localhost:3000"

### Health
GET {{baseUrl}}/health
```

`{{ baseUrl }}` with spaces works too. Names may contain letters, digits, `_`, `-` and `.`. A value can refer to other variables, up to five levels deep. An unknown variable stays as written, and `pulseapi run` counts that request as failed.

## Environment files

Values that differ between setups, and secrets, go into files next to the `.http` file. For `api.http`:

| File | Used when |
| --- | --- |
| `api.env` | No environment is chosen |
| `api.staging.env` | You pass `--env staging` or pick `staging` in the app |

```bash
# api.staging.env
baseUrl=https://staging.example.com
token=secret
```

A named environment replaces `api.env`, so repeat every value it needs. Add `*.env` to `.gitignore` to keep secrets out of the repository.

:::caution
A misspelled `--env` name is not reported. The run continues without any environment file.
:::

## Which value wins

From strongest to weakest:

1. A captured value
2. `--var name=value` on the command line
3. The environment file
4. `@name` in the `.http` file
