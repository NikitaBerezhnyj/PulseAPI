# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A developer who keeps requests next to code. PulseAPI sits in a window beside the editor and the terminal: they send a request, check the response and the checks, and go back to the code.

## Product Purpose

A lightweight Postman alternative: a desktop app and a curl-like CLI over plain `.http` files that live in Git. It sends requests, runs checks and captures, switches environments, load tests, and runs a whole file in CI. Success is a developer getting an answer about their API quickly without the requests leaving the repository.

## Positioning

The `.http` file is the source of truth. The desktop app and the CLI read and write the same file, and saving never reorders, renames or drops what the user wrote.

## Operating Context

- Short, repeated visits: open, pick a request, send, read the result, return to the editor.
- The file can change on disk at any time (editor, `git pull`); the app reloads it.
- Request and group names are user text and may be in any language, including Cyrillic.

## Capabilities and Constraints

- Features and behaviour are specified in `docs/SPEC.md`; terms are in `docs/GLOSSARY.md`.
- Tauri 2 desktop app (React and TypeScript UI, Rust core), used offline: fonts and assets are bundled.
- UI text is English. Plain CSS modules and tokens, no UI framework.
- Light and dark themes, following the system setting.

## Brand Commitments

- Name: PulseAPI.
- The current app icon is not part of the brand. The user will make the real one after the design direction is settled; until then use a neutral placeholder.

## Product Principles

1. What the app shows is what the file says.
2. Sending and reading the result is the shortest path in the interface.
3. A failed check or error is impossible to miss.
4. The app stays out of the way of a developer who is mid-task in another window.

## Accessibility & Inclusion

Keyboard operable throughout, visible focus, status never carried by colour alone.
