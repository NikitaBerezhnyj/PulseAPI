---
title: Getting started
description: Build PulseAPI and put the command on your PATH.
---

Download the Windows or Linux installer from the [latest release](https://github.com/NikitaBerezhnyj/PulseAPI/releases/latest). Each download is an archive with the installer inside. On macOS, build from source. These pages describe version 1.1.0 and later.

You can also build PulseAPI from source.

## Build it

Install [Node.js](https://nodejs.org), [Rust](https://rustup.rs) and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your system, then run:

```bash
git clone https://github.com/NikitaBerezhnyj/PulseAPI.git
cd PulseAPI
npm install
npm run tauri build
```

The build writes installers to `src-tauri/target/release/bundle/` and the program itself to `src-tauri/target/release/`, named `PulseAPI` (`PulseAPI.exe` on Windows).

To try the app without building installers, use `npm run tauri dev`.

## Get the `pulseapi` command

The desktop app and the command line tool are one program. With a command such as `run` it prints to the terminal and exits, and without one it opens the window.

These pages call it `pulseapi`. Add an alias, or copy the file into a folder on your `PATH` under that name.

```bash
alias pulseapi=/path/to/PulseAPI
```

## Send a first request

```bash
pulseapi https://httpbin.org/get
```
