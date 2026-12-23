---
title: PulseAPI
description: Send and test HTTP requests that live in plain .http files next to your code.
---

PulseAPI keeps your requests in a `.http` file inside the repository. You review changes to it like any other code, and run the same file from a desktop app, a terminal or CI.

```http
@baseUrl = "https://httpbin.org"

### Create user
# expect: status == 200
# expect: json.json.name == Ann
POST {{baseUrl}}/post
Content-Type: application/json

{ "name": "Ann" }
```

```bash
pulseapi run api.http
```

```text
PASS  POST Create user  200  312ms
0 of 1 requests failed
```

## Where to go next

- [Get the app running](getting-started/)
- [Work in the desktop app](desktop-app/)
- [Learn the `.http` format](http-files/)
- [Run requests from the command line](cli/)
