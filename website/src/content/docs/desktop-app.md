---
title: Desktop app
description: Open a file, send requests, read responses and run load tests.
---

## Open a file

On the start screen, open a `.http` file (`Ctrl+O`), create one (`Ctrl+N`) or drop one onto the window. Your last eight files are listed there.

The app saves your edits to the file as you work. If the file changes on disk, in your editor or after a `git pull`, the app reloads it. If you have an edit that is not saved yet, it shows **File changed on disk** with a **Reload** button instead.

## Add requests

The `+` button next to the search field creates a request or a group, or imports a `curl` command. Drag a request to another group, or use **Move to…** in its context menu. After deleting something you have a few seconds to undo it.

## Edit and send

A request has sections for params, headers, auth, body and [checks](../checks/).

- **Auth** writes the `Authorization` header for Bearer or Basic.
- **Body** can be JSON, XML, raw text or a file. Picking a type adds `Content-Type` if it is missing.

Press **Send** or `Ctrl+Enter`. The copy button beside **Load test** turns the request into a `curl` command.

## Read the response

The top line shows status, time, size and how many checks passed, and failed checks appear right under it. Below are the **Body**, **Headers** and **Checks** tabs. **Raw** appears when formatting changed the body, so you can see exactly what the server sent.

## Variables and environments

**Variables** at the bottom of the sidebar edits the `@variables` of the file. When environment files sit next to it, a selector above the request switches between them. See [Variables and environments](../variables/).

## Load test

**Load test** asks for the number of requests, the duration and the number of concurrent users, then runs the current request. A response below status 400 counts as a success.

## Settings and shortcuts

The gear opens Settings, where you choose the System, Light or Dark theme.

On macOS use `Cmd` instead of `Ctrl`. Shortcuts follow the physical key, so they also work on non-Latin layouts.

| Keys | Action |
| --- | --- |
| `Ctrl+Enter` | Send the request |
| `Ctrl+N` | New request |
| `Ctrl+K` | Search requests |
| ``Ctrl+` `` | Show or hide the response |
| `Ctrl+,` or `Ctrl+/` | Open Settings |
| `Esc` | Close a dialog or menu, cancel renaming |
| `Enter` | Confirm renaming |
