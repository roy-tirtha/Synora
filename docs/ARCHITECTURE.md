# System architecture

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
