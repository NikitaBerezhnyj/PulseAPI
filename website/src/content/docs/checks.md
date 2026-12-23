---
title: Checks and captures
description: Test a response and pass its values to the next request.
---

## Check a response

Put `# expect:` lines above the request line. They run after every send, in the app and in `pulseapi run`.

```http
### Get user
# expect: status == 200
# expect: time < 500
# expect: header.content-type contains json
# expect: json.data.items[0].id exists
GET https://api.example.com/users/1
```

| Target | Meaning |
| --- | --- |
| `status` | Status code |
| `time` | Response time in milliseconds |
| `size` | Body size in bytes |
| `header.<name>` | A response header |
| `body` | The whole body as text |
| `json.<path>` | A JSON field: dots for keys, `[n]` for array items |

The operators are `==`, `!=`, `<`, `<=`, `>`, `>=`, `contains`, `exists` and `!exists`. A value can be a number, `true`, `false`, `null` or text, with or without quotes.

## Capture a value

A capture saves part of a response as a variable for the requests that follow. The source is `json.<path>` or `header.<name>`.

```http
### Log in
# capture: token = json.token
POST https://api.example.com/login
Content-Type: application/json

{ "user": "ann", "password": "{{password}}" }

### Profile
GET https://api.example.com/me
Authorization: Bearer {{token}}
```

The second request depends on the first, so run the whole file. Running only `Profile` leaves `{{token}}` unresolved, and the run fails.
