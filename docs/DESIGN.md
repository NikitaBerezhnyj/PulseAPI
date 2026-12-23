# PulseAPI design

Values live in `src/styles/variables.css`. This file says what they mean and how to use them.

## Concept: API reference

A request reads like a page of good API documentation: a contents rail, the request name as the page title, one endpoint box with Send, headed sections, and the response in a pane underneath. Sans is the app's voice; mono is for anything that is text in the `.http` file or on the wire.

Assumed scene: a developer with the app beside an editor, often at half-screen width. Light and dark follow the system unless chosen in Settings; the response pane follows the theme.

## Palette

Values are in `variables.css`. Deep indigo ink on white in light, indigo night with lavender ink in dark.

| Token | Use |
| --- | --- |
| `--color-bg` | document background, inputs |
| `--color-surface` | contents rail, quiet buttons |
| `--color-surface-alt` | hover, selected row, `code` |
| `--color-border` | hairline under headings and rows |
| `--color-accent` | Send, active request, active tab, focus ring |
| `--color-success` | 2xx, passed check |
| `--color-warning` | 3xx, 4xx, unresolved variable, file changed on disk |
| `--color-error` | 5xx, transport error, failed check, destructive action |

`[data-pane="response"]` redefines these tokens so the pane is tinted in light and deeper in dark (also used by the `.http` example on Home). Status colour never appears without a word, number or icon. No literal colours outside `variables.css`.

Methods are coloured mono text (11px, weight 600), no chip, aligned at the right of their rail row. Hues are `--method-*`, in the rail and in the endpoint box.

## Typography

- UI: **Source Sans 3**, weights 400, 600, 700.
- File: **Source Code Pro**, weights 400, 600.

Both come from `@fontsource/*` and cover Cyrillic. Sizes: 13 meta, 15 default, 16 buttons in the endpoint box, 19 section headings, 24 response status, 24–32 request title (scales with width). No uppercase labels except methods.

## Spacing, radius, depth

- Spacing steps: 2, 4, 8, 12, 16, 24, 32 (`--space-xs` … `--space-xxxl`). Inside a control 4–8, between controls 8, around a region 12–16, between sections 24.
- Control height 32px (`--control-height`); endpoint box controls 36px. Rows 32px (`--row-height`). Hit targets never under 28×28. Document gutter is `--page-gutter` (16–32px).
- Radius: 4px tags and drag ghosts, 6px controls, 10px the endpoint box, menus and modals. No pills.
- Regions are separated by hairlines and whitespace, not by cards. No cards inside panels. Shadows only on things that float (menus, modals, toasts, drag ghost).

## Motion

- `--transition-fast` 100ms for colour and border on hover and press.
- `--transition-normal` 160ms for menus, toasts and modals: fade with a 4px rise, ease-out. `--transition-slow` 220ms for showing or moving the response panel.
- Nothing moves on hover, nothing scales or bounces. Panel resizing and switching requests are instant.
- `prefers-reduced-motion`: transitions off.

## Components

**Buttons.** One primary per view: `data-variant="primary"` (accent fill, on-accent text, weight 600). Send in the workspace, the confirming action in a modal, Open on Home. Everything else is quiet: raised fill, 1px line, text colour; hover lightens line and fill. Icon-only buttons have no border or fill until hover and always have a `title`. Destructive actions are quiet with error text. Disabled is 50% opacity. No lift, no shadow.

**Keyboard.** Ctrl (Cmd on macOS) shortcuts: Enter sends, N new request, K search, ` shows or hides the response, `,` or / opens Settings. They are ignored while a dialog is open. On a non-Latin layout they follow the physical key. Both splitters (sidebar, response) are focusable separators that resize with the arrow keys.

**Focus.** 2px accent outline on `:focus-visible` for every control; `outline: none` is allowed only with an equal replacement. Inputs also turn their border accent.

**Inputs.** 1px line, 6px radius; key/value rows are borderless definition rows with a hairline until hovered or focused; mono when the value belongs to the file. Placeholder is muted. Invalid: error border and a message below that says how to fix it. An unresolved `{{var}}` is warning colour with a dotted underline; a resolved one is accent.

**Tabs.** A text row on a 1px line: muted, active is text colour with a 2px accent underline. No boxes or fills. A count follows the label as muted mono (`Headers 3`). Used for the response (Body / Headers / Checks). The request settings are not tabs, see Request sections.

**Request sections.** Params, Headers, Auth, Body and Checks are stacked in one scrolling column, each a document heading over a hairline: name, count (muted mono), chevron at the right. A section that has content starts open, an empty one starts closed. A closed row shows a one-line summary in mono (`Accept, X-Trace`, `Bearer token`, `JSON · 214 B`, `status == 200, 1 capture`) or "None". Closed sections stay mounted, so unchecked rows and body drafts survive. Opening or closing is the user's choice for that request and is not reset by editing.

**Failed checks** stay pinned between the status strip and the tabs while Body or Headers is open.

**Status strip.** One 52px line, status large in sans and the rest mono, at the top of the response: status code and reason (coloured by class, weight 600), time, size, check result (`3/4 passed`), content type, then the Enlarge button at the right. Copy, and Raw/Pretty only when formatting would change the body, sit at the right of the Body/Headers/Checks tab row. Items are separated by 12px, no boxes. The content type is hidden when the pane is narrower than 700px.

**Lists.** Request rows: name, method at the right, 34px high. Active row: rounded hover fill and accent bold name; no side stripe. Row actions appear on hover and on keyboard focus.

**Settings.** One dialog, reachable from Home and the workspace: Theme (a select: System, Light, Dark; stored in localStorage, applied to the window title bar too), then the keyboard shortcuts. Load test parameters are not here: Load test opens them with a Run button.

**Width.** The workspace uses the whole window; sections, the title row and the endpoint box have no max width.

**States.** Empty: one sentence saying what belongs here and the action or shortcut that fills it, left-aligned where the content will appear. Loading: muted text in place. Error: error colour, the raw message in mono, and what to do next. Copy is plain, no slogans.

## Layouts

### Workspace

Three regions separated by lines.

1. **Sidebar**, surface, 270px, 232px in narrow windows (resizable 208–480). One header row: the icon (30px), the file name in mono, the save state (shown only while Saving… or Not saved) and Close file. Then search with a + button that opens New request, New group and Import curl; the request tree; and a one-row footer: Variables on the left, the Settings gear on the right. Nothing else goes here: actions on a request live in the request, app preferences live in Settings. The context menu is keyboard-operable (arrows, Home, End, Esc) and offers Move to… for every other group, since drag is not the only way. Deleting a request or group shows a toast with Undo for 8 seconds.
2. **Request**, ground. A title row: request name, environment select (only when environment files exist), Load test, Copy as curl, response toggle; it wraps when narrow. Below it the endpoint box: method, URL, Send (primary). While sending, Cancel takes Send's place. Then the sections.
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

No card around it. A page in the VS Code welcome spirit: content column max 1200px, centred both ways, a Settings gear in the top right corner, two columns (main and an explainer) that stack under 900px.

- Header: the mark, "PulseAPI" and one muted line about `.http` files in Git.
- Start: Open file (primary, Ctrl+O) and New file (quiet, Ctrl+N), with a note that the window accepts a dropped file.
- Recent files under Start: each row has the file name (mono, text) over its folder (mono 12, muted), a remove button on hover or focus. Missing files are muted and marked "missing".
- With no recent files: "Files you open appear here."
- Explainer column, always visible: "What goes in a .http file", seven mono lines in a bordered panel (variable, `###` name, request line, header, body, `# expect`, `# capture`), each with a one-line note.
- The whole window is the drop target; while dragging, a dashed accent inset outline and "Drop to open".

## Mark

An indigo P with a teal dot (request and passed response) on a pale lavender square. Source is `assets/icon/icon.svg`, used as it is in Sidebar and Home; bundle icons come from `npm run tauri icon assets/icon/icon.png`.
