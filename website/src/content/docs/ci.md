---
title: Continuous integration
description: Fail a build when an API check fails.
---

`pulseapi run` exits with code 1 on failure, so it works as a test step. The runner needs a PulseAPI [built from source](../getting-started/) and available as `pulseapi`.

```yaml
- name: API tests
  shell: bash
  run: pulseapi run api.http --env ci --var token=${{ secrets.API_TOKEN }}
```

Commit an `api.ci.env` only if it has no secrets. Pass secrets with `--var`, as above.

## Windows runners

Keep `shell: bash`. PowerShell does not wait for the release program and loses its exit code, so a failing run can look successful. If you must use PowerShell, pipe the output:

```powershell
pulseapi run api.http | Out-Host
```
