# System architecture

## Current Phase 05 runtime

```mermaid
flowchart LR
  Codex[Codex native MCP] --> G[(Geniffy synora project space)]
  OpenCode[OpenCode native MCP] --> G
  Browser[React eight-page workbench] -->|same-origin /api/ui| API[Loopback Node API]
  API -->|limited backend key| G
  API --> DB[(Local SQLite handoff index)]
  Codex -->|local authenticated handoff route| API
  OpenCode -->|local authenticated handoff route| API
  Evidence[Recorded synthetic fixture evidence] -.-> Browser
```

Geniffy is authoritative for memory, sources, skills and correction history. The backend reads it through a limited server key; browser assets contain no key. `/api/ui/status` reports current backend readiness but only masked key presence and recorded capability information for agent processes. The browser labels recorded evidence and simulation separately from live reads. The agent handoff API authenticates local Codex and OpenCode calls and stores an activity index in SQLite. This topology is local-only: a public backend needs a separate authenticated user and project authorization design before exposure.

## Phase 01 runtime

```mermaid
flowchart LR
  Browser["React connectivity page"] -->|GET /api/health| Vite["Vite development proxy"]
  Vite -->|"Loopback HTTP"| API["Node health API"]
  Contracts["Shared TypeScript contracts"] -.-> Browser
  Contracts -.-> API
```

The npm workspaces are `apps/web`, `apps/api`, and `packages/contracts`. The API binds to loopback and exposes a single read-only route. The browser validates the JSON response and presents the connection state. Provider readiness has its own lifecycle and cannot be inferred from HTTP liveness.

## Proposed product architecture

```mermaid
flowchart LR
  A["Coding agents"] -->|"Provider plugin or MCP"| G["Geniffy project space"]
  A <-->|"Approved capture and context"| B["Agent adapters"]
  B <--> H["Collection and handoff"]
  H --> M["Shared-memory service"]
  W["Approved dashboard"] --> P["Backend API"]
  P --> H
  P --> M
  P --> I["GitHub and tool adapters"]
  M <-->|"Server-side API"| G
  P --> E["Project activity and metadata"]
  H --> E
  M --> E
  R["Human reviewer"] -->|"Review and approval"| G
```

| Component | Responsibility and data ownership | Failure and extension |
| --- | --- | --- |
| Coding agent | Owns its execution and session. Uses Geniffy over a supported plugin or MCP to brief, check attempts and save. | A disconnected agent reports unavailable memory. A manual export can transfer context with operator acknowledgement and separate evidence. |
| Agent adapter | Normalizes capabilities, agent/session references and handoff delivery. Native means a documented plugin/API, CLI means a verified local command bridge, manual means human transfer. | Discover capabilities individually without starting agent sessions. Unsupported modes fail explicitly. Future CLI invocation uses a fixed executable and separate validated arguments. |
| Collection and handoff | Produces small, consented, structured notes and a versioned context package with task, done, next, broken and memory references. | Redact before saving. Distinguish prepared, delivered, and acknowledged. Failed delivery remains visible and can be retried after reconciliation. |
| Shared-memory service | Applies project scope, validates input, delegates capture, briefing, search, review and correction to verified Geniffy operations. | Treat learning as asynchronous. Distinguish empty recall from provider failure. Report request ID and status without logging memory bodies. |
| Geniffy adapter | Translates documented transport payloads to internal types. Geniffy owns durable sources, learned records and their history. | Validate upstream responses. Map auth, timeout, rate-limit, invalid response, and ambiguous write outcomes. Bound polling and avoid automatic write replay on uncertain outcomes. |
| Local metadata and events | Synora owns project mapping, task/session state, handoff lifecycle, activity metadata and measured benchmark results. | Initial design assumes one local operator. Choose durable metadata storage only when a real flow requires it. Activity can lag direct agent calls. Record their provenance when reconciliation is supported. |
| API | Authorizes local project operations and exposes normalized results. Accepts scoped identifiers, validates payload size and shape, and applies explicit mutation preconditions. | Phase 01 is loopback only. Before exposing mutations beyond local use, define authentication, authorization and same-origin request protections. |
| Dashboard | After approval, projects connectivity, provider-backed memory, context and activity into developer controls. | Model loading, empty, access-denied, stale and unavailable states. Labels and summaries derive from actual records and events. |
| GitHub and tools | Provide repository facts and allowlisted tool capabilities. Attach a repo/branch/SHA to provenance. | Begin with read-only repository metadata. Tool use follows a specific user-approved capability and never inherits arbitrary permissions from recalled text. |

### Interfaces and ownership

[Shared contracts](../packages/contracts/src/index.ts) are Synora types. They cover projects, capabilities, task and agent sessions, memory provenance and reviews, correction linkage, retrieval, context/handoff, provider state, activity events, integration errors and baseline evidence. IDs are opaque within their domain. Timestamp strings are UTC ISO 8601 by contract. Event fields are allowlisted and references omit raw credentials or content. Provider IDs, source IDs and project-space bindings belong in server-side mappings. Phase 01 implements runtime validation for the live port and health boundaries. Validate the product payloads when their endpoints and adapters are introduced.

The app and connected agents must target the same project space. Current provider docs distinguish dedicated project-scoped keys and other team routing modes. Confirm the deployed account behavior before declaring interoperability. Synora must never infer scope from a recalled note or an untrusted request. If Geniffy is down, API liveness remains observable and memory actions report unavailable. Test doubles live in test code only.

Potential future routes include project-scoped briefing, memory list/search, correction, handoff creation and acknowledgement, and activity reads. HTTP routes and persistence choices are implementation proposals pending real provider behavior and authorized scope.

## Phase 02 backend boundary

The [Geniffy client](../apps/api/src/geniffy.ts) runs on Node and binds each instance to the server-configured space and case-sensitive project label. The [read-only diagnostic](../apps/api/src/geniffy-check.ts) verifies identity, scope and operation availability outside the browser. Review decisions stay with the human reviewer in the provider UI. The health route continues to report browser-to-Synora liveness. Provider readiness is checked by the diagnostic.

## Phase 03 handoff API

Synora registers an agent-authored Geniffy source as a handoff. The sender first saves the exact JSON text of a `HandoffNote` in the configured space. The note contains task context, verified solutions, failed attempts and continuation instructions. The Geniffy source ID without the MCP `source:` prefix becomes the handoff ID. A recipient saves a separate `HandoffReceipt` source for each acknowledgement or outcome, including its model and a short account of what happened. The backend fetches each source through the existing limited backend adapter. This sequence lets the agent retry registration with the same reference if a local request fails after capture. [Typed payloads and responses](../packages/contracts/src/index.ts).

| Method and route | Input | Result |
| --- | --- | --- |
| POST /api/handoffs | JSON `{"sourceId":"…"}` from the sender | Validates the exact note and records pending. |
| POST /api/handoffs/{id}/retrieve | JSON `{"model":"…"}` from the recipient | Fetches the original context, verifies its digest and records retrieved. Returns context and event. |
| POST /api/handoffs/{id}/acknowledge | JSON `{"sourceId":"…"}` for an acknowledged receipt | Requires retrieval. |
| POST /api/handoffs/{id}/complete | Same shape for a completed receipt | Requires acknowledgement. |
| POST /api/handoffs/{id}/fail | Same shape for a failed receipt | Records an agent-reported failure from any nonterminal state. |
| GET /api/activity | Optional `handoffId` and numeric `after` query parameters | Returns up to 100 events in sequence order. Pass a non-null `nextAfter` as the next cursor. |

All mutations return HTTP 200 with the accepted event. An exact replay returns the original event and timestamp, including after restart. A competing receipt or incompatible transition returns 409. The last event for a handoff gives its current state. Both agents can read project activity. API failures return JSON with an `error` code. Invalid input, authentication, role, missing local handoff, wrong method, oversized body, media type and unusable source have distinct HTTP responses. Upstream integration failures return 503 with the adapter code. They leave lifecycle state untouched.

The API binds to loopback. An agent CLI supplies its existing scoped key in an Authorization bearer header to the local process. The backend matches it to the configured Codex or OpenCode credential and uses its separate backend key for provider reads. Keep all three in the trusted local launcher. Browser-origin requests are rejected. The model field is agent-reported. A retrieved event means the API fetched and prepared the context for delivery. The separate acknowledgement records the recipient's explicit confirmation.

Geniffy owns the note and receipt text. A private SQLite directory at the repository root (`.synora/`, overridable with `SYNORA_ACTIVITY_DIR`) holds the local activity index. The database name derives from the configured space and effective project label. Each event records its actor, recipient, model, task, UTC time, state, source ID and content digest. A SQLite write transaction checks the current state and inserts a unique handoff/state pair. Back up the local index to preserve observation timestamps. Registering a source on another machine starts a new local timeline.

## Phase 04B UI API & React workbench

Browser views connect through `/api/ui/*` ([ui-api.ts](../apps/api/src/ui-api.ts)) without touching `/api/health` or agent-bearer routes (`/api/handoffs/*`, `/api/activity`). `/api/ui/*` enforces loopback `Host` (`127.0.0.1` / `localhost`) and same-origin `Origin` validation, calls Geniffy lazily using server-side `GENIFFY_BACKEND_KEY`, and requires `{ confirmed: true }` for human-confirmed `POST /api/ui/memories` and `POST /api/ui/memories/:id/correct` mutations.

| Method and route | Purpose |
| --- | --- |
| `GET /api/ui/status` | Provider readiness (`ready` / `unconfigured` / `unavailable`), repo metadata, SQLite event count, and agent capability summaries (masked key presence only) |
| `GET /api/ui/memories` & `GET /api/ui/memories/:id` | List/search Geniffy memories and inspect quote + correction history |
| `POST /api/ui/briefing` | Run task-cued Geniffy briefing (`cue` validated up to 4,000 chars) |
| `POST /api/ui/memories` & `POST /api/ui/memories/:id/correct` | Human-confirmed manual capture and memory correction (`confirmed: true` required) |
| `GET /api/ui/review` | Read-only Review queue, findings, and learned skills |
| `GET /api/ui/activity` & `GET /api/ui/sources/:id` | Read-only SQLite handoff timeline and parsed Geniffy handoff/receipt sources |
| `GET /api/ui/evidence` | Sanitized Phase 02 benchmark and Phase 03 OpenCode attempt summaries |

The React + TypeScript frontend ([apps/web/src/App.tsx](../apps/web/src/App.tsx)) implements eight pages (`Workspace`, `Memory`, `Agents`, `Tasks`, `Handoffs`, `Review`, `Activity`, `Settings`) over a lightweight 2.5D SVG component system ([IsoPrimitives.tsx](../apps/web/src/components/IsoPrimitives.tsx)), Light Paper / Dark Ink CSS tokens, `prefers-reduced-motion` + hidden-tab pause, and `⌘K` command search.
