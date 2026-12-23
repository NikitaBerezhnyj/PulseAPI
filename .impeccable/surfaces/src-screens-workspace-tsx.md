---
version: 1
slug: "src-screens-workspace-tsx"
primary_target: "src/screens/Workspace.tsx"
related_targets: ["src/screens/Home.tsx","src/App.css"]
---

Scope: the whole desktop app (Workspace, Home, modals). Visitor mode: Operate. Audience: a developer with the app beside the editor, often at half-screen width. Job: send a request, read the result and checks, go back to code. Light and dark follow the system unless picked in Settings. Constraints: features in docs/SPEC.md and behaviour in docs/DESIGN.md stay; the app icon is assets/icon/icon.svg.

## Direction contract
THESIS: a request reads like a page of good API reference documentation; refuses the dense boxed dashboard of generic API clients.
OWN-WORLD: white and deep-indigo ink (dark: indigo night), tinted contents rail, one indigo action, teal method/success, red failure, a dark response pane in both themes; Source Sans 3 and Source Code Pro; hairline rules under large section headings, 10px radius on the endpoint box, 6-7px elsewhere.
STORY: pick a request in the contents, read it as a document, press Send, read status and checks below.
FIRST VIEWPORT: 208-300px contents rail; big request name; endpoint box with method, URL and Send; headed sections (Params, Headers, Auth, Body, Checks) as definition rows; dark response pane along the bottom.
FORM: API reference documentation, position 1 of the ordered list (user picked the pick card); seed:37a68c830ec31cb3; chosen sketch .impeccable/mocks/decision/pick.html.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
