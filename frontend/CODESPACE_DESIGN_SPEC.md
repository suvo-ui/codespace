# Codespace Workspace Design Handoff

**Status:** Design handoff; implementation not started. Product decisions explicitly confirmed by the user take precedence over conflicting or incomplete Stitch artifacts. Assumptions, recommendations, and unresolved details are identified separately.

## Confirmed design decisions

- Canonical design source: Stitch project `5113153613724935954`.
- Running Preview is a clean, neutral empty preview state. The FeedbackOS sample app is not part of the intended design.
- Code Mode is read-only file inspection. It has no active editor tabs, syntax highlighting, or editing-specific UI.
- Keep the AI Agent permanently visible, keep Preview and Code as tabs in the same main workspace, and keep the terminal full-width at the bottom.
- Use JavaScript and JSX (`.js` / `.jsx`) in the eventual frontend implementation.
- Preserve the existing React/Vite frontend, endpoint utilities, Socket.IO connectivity, and sandbox/Kubernetes architecture.
- Preserve Inter for interface typography and JetBrains Mono for code/terminal content. Both fonts appear in the retrieved screen HTML.

These decisions define intended product behavior. Pixel values and implementation behavior not explicitly covered here remain observations or open questions, not additional confirmed requirements.

## Repository and implementation context

The repository is an existing Vite application using React 19, JavaScript ES modules, JSX, Tailwind CSS v4, and `socket.io-client`. `src/main.jsx` mounts the current `src/App.jsx`; `src/index.css` supplies global styles. Sandbox endpoint construction and connectivity behavior already live in `src/services/endpoints.js` and `src/services/sandboxConnectivity.js`. The current page is a temporary connectivity proof of concept, not the eventual workspace.

The backend integration audit describes the existing contracts as `POST /api/sandbox/start`, `GET /api/sandbox/health`, Socket.IO on the sandbox-specific `<sandbox-id>.agent.localhost` hostname (port 3000), and application preview on `<sandbox-id>.preview.localhost` (port 5173). The agent currently exposes a shared PTY and `terminal-input` / `terminal-output` events. The audit does not describe lifecycle list/get/stop/delete routes, an auth scheme, a readiness endpoint, or a frontend API proxy. The design handoff must not introduce replacement backend APIs or alter the sandbox/Kubernetes architecture.

Future frontend implementation is constrained to `.js` and `.jsx`. Existing functionality and connectivity behavior should be retained while workspace components are added or adapted. This document does not prescribe code changes.

## Stitch sources and screen references

The project list contains both the original project and a migrated copy. The canonical source is the migrated project, selected because it contains exactly the three canonical screen titles requested:

- **Working project:** `5113153613724935954`, “MIGRATED COPY of Codespace — AI-Native Development Environment” (private, `DESIGN_V2`).
- **Original source project:** `5916774614887255828`, “Codespace — AI-Native Development Environment” (private, `PROJECT_DESIGN`; contains six screens including historical/duplicate states).
- **Design-system resource in working project:** `assets/canvas_node_node_assets_367c43e6ae624df2b8286fd10cd7f22a`, displayed as “Design System”; its embedded document calls itself “Digital Workshop”.

| Canonical state | Working-project screen ID | HTML resource | Source-project screenshot resource |
| --- | --- | --- | --- |
| Codespace Refined Workspace (empty Preview) | `node_2ea7eab637e64b7ca615ec0c50afacb7` | `projects/5113153613724935954/files/node_2ea7eab637e64b7ca615ec0c50afacb7` | `projects/5916774614887255828/files/17014348469398493956` |
| Codespace — State 1: Running Preview | `node_7fc2e24ca14c4bfaaa6a09fa1ab8a772` | `projects/5113153613724935954/files/node_7fc2e24ca14c4bfaaa6a09fa1ab8a772` | `projects/5916774614887255828/screens/7fc2e24ca14c4bfaaa6a09fa1ab8a772/fileEntries/screenshot` |
| Codespace — State 2: Code Mode | `node_eccf34791e2b4923b6c283657f84ca00` | `projects/5113153613724935954/files/node_eccf34791e2b4923b6c283657f84ca00` | `projects/5916774614887255828/files/c911e148215744178ef0e66e779425a0` |

Stitch `download_file` returned HTML for all three canonical screens. Their `get_screen` screenshot fields were empty, and screenshot download attempts from the canonical project returned “Requested entity was not found.” For visual review, corresponding screenshot assets were retrieved from the original project using the resource IDs above. The original project is only a screenshot reference; the canonical project remains `5113153613724935954`. Source and migrated HTML are not byte-identical. The empty screenshot is JPEG 1600×1280; Running Preview and Code Mode are PNG 2560×2048. Stitch lists all three canonical canvases as 1280×1024. All have a 5:4 aspect ratio, but screenshot pixel dimensions vary.

### Screen consistency inspection

The three canonical screens share the same 5:4 canvas, dark workspace shell, Inter UI typography, left agent pane, right Preview/Code work area, and bottom full-width terminal. The canonical Running Preview HTML is an empty-state placeholder, consistent with the confirmed product decision. The original project's screenshot showing FeedbackOS is stale/non-canonical for intended content and must not be reproduced. The design-system manifest and screen HTML disagree on palette, typography sizing, spacing, and naming; see “Token comparison and recommended system.”

## Workspace architecture and proportions

The canonical composition is a global top bar, a two-column work region, and a terminal spanning the complete width underneath. The AI Agent remains visible while Preview or Code is selected. Preview and Code are tabs within the right-hand work area, not separate page layouts. The file explorer is nested inside Code mode rather than being a permanent fourth column.

At the 1280×1024 Stitch canvas, the HTML expresses the agent pane as `w-[36%] min-w-[380px] max-w-[500px]`; the right workspace takes the remaining width. This yields a nominal agent width around 461px and right area around 819px at 1280px, within those min/max constraints. A full-width divider/resize handle is `h-1.5` (6px). These are authored CSS/Tailwind values, not proof of a fully implemented resize interaction. The shell uses `h-screen overflow-hidden`.

| Region | Observed sizing / proportion | Notes |
| --- | --- | --- |
| Global header | 44px (`h-11`) | Workspace identity and global controls. |
| AI Agent header | 40px (`h-10`) | Subtle “Assistant” heading. |
| AI Agent pane | 36%, min 380px, max 500px | Left side; conversation scrolls and composer is anchored at bottom. |
| Main work area | Remaining width (nominally 64%) | Preview/Code tabs and selected content. |
| Terminal resize divider | 6px (`h-1.5`) | Full width. Resizing behavior is not specified by the static designs. |
| Terminal | 176px (`h-44`) | Full width below all primary panels; tab strip is 28px (`h-7`). |

Exact splitter affordance, drag constraints, persistence, minimum heights, and narrow-screen behavior are not specified in Stitch. Proportions should be treated as the observed desktop reference, not as verified production constraints.

## Typography

The screen HTML loads **Inter** at weights 400, 500, and 600 for interface text, and **JetBrains Mono** at weights 400 and 500 for code and terminal content. Material Symbols Outlined is loaded for icons. UI text is generally 12–13px, metadata around 11px, and terminal output 12px monospace. Body rendering is antialiased. The design-system document instead declares a 16px base body size and omits a monospace family in the migrated project manifest. The confirmed font families are Inter and JetBrains Mono; exact role sizes remain a design-token decision. In Code Mode, use JetBrains Mono for readable file contents, without syntax coloring, editor chrome, or an active-tab treatment.

Use the screen HTML typography as an observed visual reference, while treating exact role sizes and the base scale as requiring confirmation. The screenshot shows understated headings, comfortable conversation blocks, and secondary metadata kept visually quiet. Avoid adding labels or density beyond what the screens show.

## Color tokens and surfaces

The screen HTML’s embedded Tailwind theme defines the following palette:

| Token | Screen HTML value |
| --- | --- |
| `base` | `#141518` |
| `surface` | `#1a1b1f` |
| `surface-elevated` | `#202227` |
| `surface-subtle` | `#17181c` |
| `border` | `#2a2c33` |
| `border-subtle` | `#22242a` |
| `text-primary` | `#ededee` |
| `text-secondary` | `#8f939e` |
| `text-muted` | `#646772` |
| `accent` / hover | `#4f78e8` / `#4368cf` |
| `accent-subtle` / border | `rgba(79, 120, 232, .12)` / `rgba(79, 120, 232, .35)` |
| `success` | `#22c55e` |
| `danger` | `#ef4444` |

Success and danger are state colors in the HTML theme. The design system manifest reports a different palette: primary `#91a7bf`, accent `#e06c75`, neutral `#111316`, surface `#1e293b`, background `#0f172a`, border `#334155`, and other slate-based text and status colors.

### Recommended consistent color system (proposal, not a confirmed user decision)

Use the **screen HTML palette** as the implementation baseline: it matches the approved quiet charcoal workspace and its blue accent is the only accent in that screen system. Keep success and danger colors only for meaningful states. Do not merge in the manifest’s rose accent or slate surfaces. This is a recommendation to resolve the source conflict, not a claim that the user has approved individual hex values. If a later visual review changes the palette, update this token table and the design system together.

## Spacing, sizing, and component styling

The design-system manifest describes an 8px spacing basis (`xs` 4px, `sm` 8px, `md` 16px, `lg` 24px, `xl` 32px). The screen HTML uses Tailwind measurements including 10px padding/gaps (`p-2.5`, `gap-2.5`), 12px (`p-3`), and a 4px utility rhythm, so its composition is not strictly on the manifest’s 8px increments. Observed radii in HTML are restrained: default 4px, `sm` 3px, `md` 4px, `lg` 6px. Scrollbars are 6px. Manifest radii are 2, 4, 6, 8, 12px and full. Border lines are 1px, low contrast. These are source comparisons, not proof of a complete token contract. Exact spacing and radii remain unspecified; use the HTML values as provisional reference if implementation proceeds before a token decision.

## Component hierarchy

1. **Workspace shell**
   - Global top bar.
   - Main horizontal split: AI Agent / main work area.
   - Bottom full-width terminal with divider.
2. **AI Agent pane**
   - Pane heading.
   - Scrollable conversation history.
   - User request and agent streamed response.
   - Tool activity / progress indicators.
   - Changed-file summary and review affordance when an agent task changes files.
   - Verification result and approve/reject actions in the shown task state.
   - Prompt composer anchored below conversation.
3. **Main work area**
   - Preview / Code tab strip.
   - Preview toolbar and viewport, or Code explorer and read-only file viewer.
4. **Terminal**
   - Terminal tab strip and shell session content/input.

Conversation text and file summaries are primary content; status metadata is subordinate. The Stitch screens are static illustrations and do not define a complete interaction model for task approval or agent execution.

## Preview empty state

In “Codespace Refined Workspace (empty Preview),” Preview is the selected tab. The right pane has a compact URL/preview toolbar and a quiet, neutral empty viewport. Its message reads “Your preview will appear here” with supporting copy directing the developer to start the development server; the terminal shows `pnpm dev`. The actual project contract in the repository/audit remains authoritative for sandbox URL construction and commands; the mock’s command is illustrative and not an API contract. **Confirmed:** Running Preview must also remain a clean, neutral empty state. Do not render the FeedbackOS app. The canonical State 1 HTML placeholder (“Live preview ready” / “Your running application will appear here as Assistant builds and updates your workspace”) conflicts slightly in copy with the canonical empty-state wording; the exact final copy is unresolved. No loading, disconnected, or preview error visuals are provided.

## Running Preview state

The canonical running state is a clean, neutral empty preview viewport, not a sample app. Keep the Preview toolbar and workspace structure consistent with the empty Preview state. Do not include FeedbackOS, sample issue cards, or other arbitrary built-in product content. The original-project FeedbackOS screenshot is a stale reference and is excluded from intended design content. A `localhost:5173` label appears in source mock material; actual sandbox preview URLs must come from the existing centralized endpoint utility and must not be hardcoded from the screenshot.

## Read-only Code Mode

“Codespace — State 2: Code Mode” keeps the AI Agent visible and selects Code in the right-hand workspace. **Confirmed:** Code Mode is read-only file inspection. It may show a collapsible explorer beside a read-only file-content view, but must not show active editor tabs, syntax highlighting, dirty/modified editor state, editing controls, or other editing-specific UI. Use JetBrains Mono for file text. The HTML and original screenshot contain editor-like elements, including tabs, syntax highlighting, and `.tsx` names; those are superseded by the confirmed product decisions. Any implementation file examples must use `.js` / `.jsx`. The reference trees differ, so exact sample filenames and contents are not design requirements.

## Terminal layout

The terminal spans the entire viewport width below both Agent and main work area. The reference has a 176px panel, a 28px tab strip, shell output, and an input prompt. Output uses JetBrains Mono at 12px with approximately 10px padding. Keep execution status legible but restrained. The static states do not define multiple terminal sessions, terminal tab behavior, resizing limits, collapsed state, or how the design maps to the existing shared PTY; these are open interaction details, not reasons to add backend session APIs.

## Interaction and responsive behavior

**Shown or strongly represented:** Preview is default-selected in the empty and running states; Code is selected in Code Mode. Agent remains visible across the states. Agent may summarize file changes and verification. The Preview toolbar includes refresh, viewport sizing, and open-in-new-tab controls. Code explorer is shown as collapsible in the artifact, but this behavior has not been confirmed. A terminal divider indicates a possible resize affordance, but actual resizing behavior is not confirmed.

**Not specified by the screenshots:** tab transition animation/state retention, actual preview refresh semantics, supported responsive viewport presets, open-in-new-tab URL lifecycle, agent streaming/error/cancel behavior, approval/rejection effects, file explorer persistence, editor mutability, terminal resizing/collapse/minimum size, keyboard shortcuts, or mobile/tablet composition. Only a 1280×1024 desktop canvas is documented. The HTML viewport meta tag does not establish a responsive layout. At smaller widths, no behavior should be inferred from this handoff.

## Backend and integration boundary

The visual preview host and editor content are presentation references. The existing `src/services/endpoints.js` and `src/services/sandboxConnectivity.js` plus `FRONTEND_INTEGRATION_AUDIT.md` govern current connectivity. Continue using existing manager routes and sandbox-specific agent/preview hostnames. Do not manually set HTTP `Host`, substitute `127.0.0.1`, invent routes, disable browser security/CORS checks, or force WebSocket-only Socket.IO transport. The visual handoff does not change existing Kubernetes or sandbox behavior and does not define isolated terminal sessions.

## Token comparison and recommended system

| Category | Canonical screen HTML | Design-system manifest | Handoff treatment |
| --- | --- | --- | --- |
| Main surfaces | Charcoal: `#141518`, `#1a1b1f`, `#202227` | Slate/navy: `#0f172a`, `#1e293b` | Recommend screen HTML palette to match the approved restrained charcoal screens. |
| Accent | Blue `#4f78e8` (hover `#4368cf`) | Rose `#e06c75`; primary `#91a7bf` | Recommend HTML blue as the single accent. Do not mix rose into it. |
| Text/borders | `#ededee`, `#8f939e`, `#646772`; borders `#2a2c33` / `#22242a` | Slate neutrals, e.g. `#f8fafc`, `#94a3b8`, `#334155` | Recommend HTML tokens provisionally; validate contrast visually if implementation begins. |
| UI typography | Inter, commonly 12–13px; metadata 11px | Inter, 16px base scale | Inter is confirmed; role sizes/base scale are unresolved. |
| Code/terminal typography | JetBrains Mono, commonly 12px | Migrated manifest omits mono family | JetBrains Mono is confirmed from actual HTML and user decision. |
| Spacing/radii | 4px rhythm with 10/12px examples; 3–6px radii | 8px basis; 2–12px + full radii | Keep the artifact’s observed dimensions as reference; exact global tokens unresolved. |

The color recommendation is a proposed resolution based on the approved visual direction and actual canonical screen HTML. It is not a confirmed user selection of hex values. The canonical project’s Design System resource is named “Design System,” while its embedded document says “Digital Workshop”; that naming mismatch does not affect the confirmed project selection.

## Proposed frontend component hierarchy (planning only)

This hierarchy is a proposal for a future handoff to implementation; it is not implemented here and does not imply new backend endpoints.

```text
App
└── WorkspaceShell
    ├── WorkspaceHeader
    ├── WorkspaceBody
    │   ├── AgentPanel
    │   │   ├── AgentConversation
    │   │   ├── AgentActivity
    │   │   ├── ChangeSummary
    │   │   └── AgentComposer
    │   └── MainWorkspace
    │       ├── WorkspaceModeTabs (Preview | Code)
    │       └── WorkspaceModeContent
    │           ├── PreviewPanel
    │           │   ├── PreviewToolbar
    │           │   └── PreviewEmptyState
    │           └── CodePanel (read-only)
    │               ├── FileExplorer
    │               └── ReadOnlyFileViewer
    └── FullWidthTerminal
```

Keep networking and sandbox endpoint construction in the existing service modules, outside presentation components. The exact component boundaries can change to fit the existing application, provided the confirmed layout and connectivity behavior remain intact.

## Proposed phased implementation plan (not authorization to implement)

1. **Baseline and preservation:** map current component/service responsibilities and capture current connectivity behavior; retain the existing endpoint utility and Socket.IO lifecycle.
2. **Shell and visual tokens:** build the permanent Agent / main workspace / full-width terminal shell in React JSX, applying the approved dark palette recommendation only after its token values are accepted; preserve the existing global app entry and styling conventions.
3. **Preview state:** add the shared Preview/Code tab strip and neutral empty preview state; bind preview URL via the existing endpoint utility, without adding routes or bypassing browser networking rules.
4. **Read-only Code Mode:** add explorer and read-only file viewer without tabs, syntax highlighting, mutation controls, or TypeScript files.
5. **Connectivity integration:** connect agent terminal events through existing Socket.IO utilities and keep cleanup, connection/error status, and output handling correct.
6. **Manual verification:** follow the existing browser connectivity checklist and visually review the workspace at the known Stitch desktop canvas. Do not infer mobile behavior until designed.

## Confirmed decisions, assumptions, and unresolved details

### Confirmed

- Use canonical Stitch project `5113153613724935954`.
- Running Preview is a clean, neutral empty state; FeedbackOS is excluded.
- Code Mode is read-only file inspection, without active editor tabs, syntax highlighting, or editing-specific UI.
- Keep Agent permanently visible; Preview and Code remain tabs in the same main workspace; terminal spans the full width below.
- Use JavaScript and JSX only.
- Preserve current React/Vite app, endpoint utilities, Socket.IO, backend routes, sandbox hosts, and Kubernetes architecture.
- Use Inter for interface text and JetBrains Mono for code/terminal; both are present in the retrieved HTML.

### Assumptions and recommendations (not confirmed decisions)

- Use the canonical screen HTML’s charcoal surfaces and blue accent as the consistent palette; avoid combining the manifest’s rose/navy palette.
- Treat the HTML’s observed dimensions, sizing, and spacing as a visual reference, not a binding token scale.
- A collapsible file explorer and hierarchical components are proposed from the artifacts, but their exact interactions and code boundaries are not decided.

### Remaining unresolved decisions

1. **Exact color tokens:** approve or adjust the recommended HTML palette, particularly the blue accent and state colors.
2. **Typography scale:** choose exact UI/body/metadata sizes; Inter and JetBrains Mono families are confirmed.
3. **Spacing and radii:** select whether to formalize the screen HTML’s tighter rhythm or the manifest’s 8px spacing basis and larger radius set.
4. **Responsive layout:** only a 1280×1024 desktop canvas is specified. No narrower viewport behavior is inferred here.
5. **Panel interactions:** splitter drag limits/persistence, terminal resize/collapse behavior, and explorer collapse behavior are not defined.
6. **Preview behavior beyond empty:** loading, disconnected, error, refresh, and viewport-control behavior need product specification; no visuals or behavior are invented here.
7. **Code viewer content/selection:** confirm whether selecting files is needed and what file contents are available; this does not change the read-only decision.

## Existing functionality risks to manage during a future implementation

- Replacing `App.jsx` wholesale could remove the existing sandbox health check, sandbox ID entry, preview iframe, terminal event handling, and error/status handling.
- Moving connection code into presentation components or failing to detach listeners could create duplicate Socket.IO connections or stale event handlers.
- Constructing hosts outside `src/services/endpoints.js` could break sandbox-specific host routing or reintroduce hardcoded IDs/localhost assumptions.
- Treating visual mock URLs as backend contracts could lead to invented routes or incorrect ports. Continue using the existing audit and service utilities as contract sources.
- A layout shell that hides or unmounts Agent/terminal when switching Preview/Code could violate the confirmed persistent layout and disrupt active connectivity state.
- The read-only Code Mode must not accidentally write sandbox files or imply direct editor mutation; agent-driven file modification remains a separate existing/product capability.
- Applying the recommended palette or changing global CSS could unintentionally alter the current connectivity page. Isolate workspace styling and preserve the existing page until its intended replacement/migration is explicitly planned.
