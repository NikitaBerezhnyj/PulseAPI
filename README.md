# PulseAPI

<p align="center">
  <img src="./assets/icon/icon.png" alt="PulseAPI logo" width="160"/>
</p>

## Overview

PulseAPI sends and tests HTTP requests that are written in plain text files. You keep a `.http` file in the repository next to the code it calls, review changes to it in pull requests, and run the same file from a desktop app, a terminal or CI.

A request with a check looks like this:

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

`run` exits with code 1 when a check fails, so this line works as a CI step without any extra script.

## Features

- Edit requests in the app or in your editor. Both work on the same file, and saving keeps your order, comments and wording.
- Check status, time, size, headers or JSON fields after every send.
- Capture a value from one response, such as a token, and use it in the next request.
- Switch between local, staging and other environments, with secrets kept in `.env` files outside Git.
- Bring a request in from a `curl` command, or copy one out.
- Load test a request and watch it run.
- Work in a light or dark theme, mostly from the keyboard if you like.

## Technologies Used

- [Tauri 2](https://tauri.app) for the desktop shell
- React and TypeScript for the interface
- Rust for sending requests, parsing files and the CLI

## Getting Started

To get started with PulseAPI, follow these steps:

1. Install [Node.js](https://nodejs.org), [Rust](https://rustup.rs) and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your system.
2. Clone the repository and run `npm install` in it.
3. Start the app with `npm run tauri dev`, or build installers with `npm run tauri build`.

## Usage

Once the project is running, you can:

1. Open [examples/demo.http](examples/demo.http), your own file or a new one. Dropping a file onto the window works too.
2. Pick a request and press `Ctrl+Enter` (`Cmd+Enter` on macOS) to send it.
3. Run a whole file from the terminal, against any environment:

   ```bash
   pulseapi run api.http --env staging
   ```

4. Send a one-off request without a file:

   ```bash
   pulseapi https://httpbin.org/get
   ```

The CLI is the desktop binary itself. A built app names it `PulseAPI`. All commands, options and the file format are described in the [documentation](website/src/content/docs/index.md), a site you can read locally with `npm install` and `npm run dev` inside `website/`.

## License & Community Guidelines

- [License](LICENSE): project license.
- [Code of Conduct](CODE_OF_CONDUCT.md): expected behavior for contributors.
- [Contributing Guide](CONTRIBUTING.md): how to help the project.
- [Security Policy](SECURITY.md): reporting security issues.
