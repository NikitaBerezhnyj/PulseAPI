---
title: The .http format
description: How requests, groups, comments and bodies are written.
---

A `.http` file is plain text, so you can write it in any editor. When the app saves it, your order, names, comments and blank lines in bodies stay as they were.

## A request

```http
### Create user
POST https://httpbin.org/post
Content-Type: application/json

{ "name": "Ann" }
```

`###` and a name start a request. The request line comes next, then headers, a blank line and the body.

## Groups

A banner of three `###` lines puts the requests below it into a group.

```http
### ==================================
### ============= Users =============
### ==================================
### List users
GET https://httpbin.org/get
```

## Comments and directives

Lines starting with `#` or `//` before the request line are comments. Some comments are instructions to PulseAPI:

| Line | What it does |
| --- | --- |
| `# expect: <target> <op> [value]` | [Checks the response](../checks/) |
| `# capture: <name> = <source>` | [Saves a value](../checks/#capture-a-value) from the response |
| `# @timeout <seconds>` | Sets the timeout for this request |
| `# @no-redirect` | Stops redirects from being followed |

## Body from a file

If the body is one line starting with `<`, the file is read when the request is sent. The path is relative to the `.http` file.

```http
### Upload
POST https://httpbin.org/post
Content-Type: application/json

< ./payload.json
```
