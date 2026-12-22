# PulseAPI design

Values live in `src/styles/variables.css`. This file says what they mean and how to use them.

## Concept: the file, annotated

PulseAPI is a view of an `.http` file that lives in Git. Two voices, never mixed:

- **The file speaks mono.** Anything that is, or will be, text in the file or on the wire: method, URL, header names and values, bodies, variable names and values, check and capture lines, request and response data, file paths.
- **The app speaks sans.** Labels, buttons, tabs, menus, messages, group and request names.

The surface is flat violet-tinted ink with cool near-white text. One signal cyan marks what runs (Send) and where you are (active request, active tab, focus). Everything else is quiet, so a failed check is the loudest thing after Send.

Assumed scene: a developer with the app next to an editor and a terminal for hours, mostly dark surroundings. Dark theme only.

## Palette

| Role          | Token                                  | Value     | Use                                                     |
| ------------- | -------------------------------------- | --------- | ------------------------------------------------------- |
| ground        | `--color-bg`                           | `#0d0e14` | window, editor and response background                  |
| raised        | `--color-surface`                      | `#14161f` | sidebar, inputs, modals, menus                          |
| raised, hover | `--color-surface-alt`                  | `#1c1f2b` | hover, selected row, chips, `code`                      |
| line          | `--color-border`                       | `#292d3d` | 1px dividers and input borders                          |
| line, hover   | `--color-border-hover`                 | `#3d4358` | input and button border on hover, scrollbar thumb       |
| text          | `--color-text`                         | `#eaebf3` | content                                                 |
| muted         | `--color-text-muted`                   | `#a1a6bd` | labels, meta, inactive tabs, placeholders, methods      |
| disabled      | `--color-text-disabled`                | `#5c627b` | disabled controls and gutters only, never information   |
| accent        | `--color-accent` (`-hover`, `-active`) | `#38d5ee` | Send, active item, active tab, focus ring, caret, links |
| on accent     | `--color-on-accent`                    | `#04141a` | text and icons on an accent fill                        |
| success       | `--color-success`                      | `#56d98b` | 2xx, passed check                                       |
| warning       | `--color-warning`                      | `#f2b04c` | 3xx, 4xx, unresolved variable, file changed on disk     |
| error         | `--color-error`                        | `#ff6b7d` | 5xx, transport error, failed check, destructive action  |

Contrast on ground / raised / hover: text 14.4 / 13.2 / 11.8, muted 7.1 / 6.6 / 5.9, accent 7.7 / 7.1 / 6.4, error 6.6 / 6.1 / 5.5; on-accent on accent 7.5.

Cyan is used because no status needs that hue (success is a plain green). Status colour never appears without a word, number or icon beside it. Tints are made with `color-mix(in srgb, var(--color-…) 12%, transparent)`; no literal colours outside `variables.css`. Modal backdrop is `--color-backdrop`.

### Method treatment

Methods are chips: uppercase mono 11px, weight 600, a 1px border and a 12% tint of the method hue, in a fixed 7ch column so names align. Hues are `--method-get` blue, `--method-post` green, `--method-put` amber, `--method-patch` violet, `--method-delete` red, anything else muted. The word still carries the meaning; the hue only helps the eye find it.

## Typography

- UI: **Golos Text** (`--font-family`), weights 400, 500, 600.
- File: **JetBrains Mono** (`--font-family-mono`), weights 400, 600.

Both come from `@fontsource/*` and cover Cyrillic, since request and group names are user text. Import any new weight in `main.tsx` before using it.

| Token              | Size | Use                                                    |
| ------------------ | ---- | ------------------------------------------------------ |
| `--font-size-sm`   | 13px | minimum: meta, methods, column labels, status strip    |
| `--font-size-md`   | 14px | default for UI and code                                |
| `--font-size-lg`   | 15px | URL field, section headings                            |
| `--font-size-xl`   | 17px | modal titles                                           |
| `--font-size-xxl`  | 20px | status code in load test results, empty state headings |
| `--font-size-xxxl` | 28px | Home title, load test key numbers                      |

Weights: `--font-weight-xs`/`sm` 400, `md` 500, `lg`/`xl` 600. Line height 1.45, code 1.6. Numbers that change or line up use `font-variant-numeric: tabular-nums`. No uppercase or letter-spaced labels except methods, which are uppercase in the file.

## Spacing, radius, depth

- Spacing steps: 2, 4, 8, 12, 16, 24, 32 (`--space-xs` … `--space-xxxl`). Inside a control 4–8, between controls 8, around a region 12–16, between sections 24.
- Control height 32px (`--control-height`); request bar controls 36px in a 56px bar. Rows 34px (`--row-height`). Hit targets never under 28×28.
- Radius: 2px tags and drag ghosts, 4px controls, 6px menus and modals. Nothing rounder, no pills.
- Regions are separated by 1px lines and the ground/raised step, not by cards. No cards inside panels. Shadows only on things that float (menus, modals, toasts, drag ghost).

## Motion

- `--transition-fast` 100ms for colour and border on hover and press.
- `--transition-normal` 160ms for menus, toasts and modals: fade with a 4px rise, ease-out. `--transition-slow` 220ms for showing or moving the response panel.
- Nothing moves on hover, nothing scales or bounces. Panel resizing and switching requests are instant.
- One moving thing: while a request is in flight, a 2px accent bar runs along the top edge of the response panel.
- `prefers-reduced-motion`: transitions off, the in-flight bar stays static.

## Components

**Buttons.** One primary per view: `data-variant="primary"` (accent fill, on-accent text, weight 600). Send in the workspace, the confirming action in a modal, Open on Home. Everything else is quiet: raised fill, 1px line, text colour; hover lightens line and fill. Icon-only buttons have no border or fill until hover and always have a `title`. Destructive actions are quiet with error text. Disabled is 50% opacity. No lift, no shadow.

**Keyboard.** Ctrl (Cmd on macOS) shortcuts: Enter sends, N new request, K search, ` shows or hides the response, / lists them. They are ignored while a dialog is open. Both splitters (sidebar, response) are focusable separators that resize with the arrow keys.

**Focus.** 2px accent outline on `:focus-visible` for every control; `outline: none` is allowed only with an equal replacement. Inputs also turn their border accent.

**Inputs.** Raised fill, 1px line, 4px radius; mono when the value belongs to the file. Placeholder is muted. Invalid: error border and a message below that says how to fix it. An unresolved `{{var}}` is warning colour with a dotted underline; a resolved one is accent.

**Tabs.** A text row on a 1px line: muted, active is text colour with a 2px accent underline. No boxes or fills. A count follows the label as muted mono (`Headers 3`). Used for the response (Body / Headers / Checks). The request settings are not tabs, see Request sections.

**Request sections.** Params, Headers, Auth, Body and Checks are stacked in one scrolling column, each a 42px disclosure row on a 1px line: chevron, name, count (muted mono). A section that has content starts open, an empty one starts closed. A closed row shows a one-line summary in mono (`Accept, X-Trace`, `Bearer token`, `JSON · 214 B`, `status == 200, 1 capture`) or "None". Closed sections stay mounted, so unchecked rows and body drafts survive. Opening or closing is the user's choice for that request and is not reset by editing.

**Status strip.** One 36px mono line at the top of the response: status code and reason (coloured by class, weight 600), time, size, check result (`3/4 passed`), content type, then the Enlarge button at the right. Pretty/raw and Copy sit at the right of the Body/Headers/Checks tab row. Items are separated by 16px, no boxes. It truncates the content type first.

**Lists.** Request rows: method column, name, 34px high. Active row: raised hover fill and accent name; no side stripe. Row actions appear on hover and on keyboard focus.

**States.** Empty: one sentence saying what belongs here and the action or shortcut that fills it, left-aligned where the content will appear. Loading: muted text in place. Error: error colour, the raw message in mono, and what to do next. Copy is plain, no slogans.

## Layouts

### Workspace

Three regions separated by lines.

1. **Sidebar**, raised, 300px (resizable 240–480). Top: file name in mono, the save state (Saved, Saving…, Not saved in error colour) and a Close file icon button. Then New request (full width) with a More menu (new group, import curl), search, the request tree, and a footer of three text rows: Variables, Load test settings and Keyboard shortcuts (Ctrl+/ opens the list). The context menu is keyboard-operable (arrows, Home, End, Esc) and offers Move to… for every other group, since drag is not the only way. Deleting a request or group shows a toast with Undo for 8 seconds.
2. **Request**, ground. A 56px request bar: method select (mono), URL (mono 14, takes the width), environment select (mono, only when environment files exist), Send (primary), Load test (quiet), Copy as curl (icon). While sending, Cancel takes Send's place. Below it the stacked sections (Params, Headers, Auth, Body, Checks).
3. **Response**, ground, under the request, a real split, not an overlay. It opens at half the window height (resizable, up to 85%) and has an Enlarge button in its strip. A request-bar button and Ctrl+` show or hide it.

Without a selected request the request region says to pick one on the left or create one.

### Response panel

Status strip, then tabs Body / Headers / Checks, then content filling the rest; only the content scrolls.

- Body: read-only CodeMirror themed from tokens, edge to edge. Binary bodies show a one-line notice with the size.
- Headers: two mono columns, names muted, hairline row dividers, duplicates kept.
- Checks: one row per check: pass/fail icon, the `expect` line in mono, the actual value at the right. Failed rows first get a 12% error tint. Captured variables and unresolved names follow as plain lists.
- Empty: "Send the request to see its response." with Ctrl+Enter, in a compact panel (no fixed height) until a response arrives. The panel never takes the last 260px of the window from the request area. Error: message in place of the strip and body.
- Load test: the strip shows progress or totals. Then, top to bottom: requests/sec, succeeded and failed as large mono numbers in one row; a percentile table (min, avg, p50, p95, p99, max); horizontal bars per status code labelled with code and count; transport errors list.

### Home

No card around it. A page in the VS Code welcome spirit: content column max 1080px, two columns (main and an explainer) that stack under 900px.

- Header: "PulseAPI" and one muted line about `.http` files in Git.
- Start: Open file (primary, Ctrl+O) and New file (quiet, Ctrl+N), with a note that the window accepts a dropped file.
- Recent files under Start: each row has the file name (mono, text) over its folder (mono 12, muted), a remove button on hover or focus. Missing files are muted and marked "missing".
- With no recent files: "Files you open appear here."
- Explainer column, always visible: "What goes in a .http file", seven mono lines (variable, `###` name, request line, header, body, `# expect`, `# capture`), each with a one-line note.
- The whole window is the drop target; while dragging, a dashed accent inset outline and "Drop to open".
