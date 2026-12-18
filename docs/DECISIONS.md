# Architecture decisions

| ID | Status | Decision and rationale |
| --- | --- | --- |
| ADR-001 | Adopted | Use npm workspaces with React + TypeScript + Vite and a Node.js TypeScript API. Use compiled ESM and Node's built-in HTTP. In development, Node runs the API TypeScript directly. Restart the API after edits. |
| ADR-002 | Adopted | Use Geniffy as the durable memory authority. Product eligibility depends on real agent MCP/plugin use; a backend API adapter complements it for in-app reads and actions. |
| ADR-003 | Adopted | Keep provider wire schemas outside shared domain types. Validate actual external boundaries as they are added. The health response distinguishes API liveness from provider integration. |
| ADR-004 | Adopted | Use Vitest and a Playwright Chromium smoke script, with Oxlint and strict TypeScript. Vite 6 and Vitest 3 were selected from locally available compatible releases. Reassess when registry access is available. |
| ADR-005 | Adopted | Use a loopback API and Vite proxy in development. Bind production API builds to loopback until a deployment boundary and access model are defined. |
| ADR-006 | Proposed | Start Phase 02 with Codex and OpenCode, using documented Geniffy connections. Evaluate actual Antigravity and Grok Build versions before selecting native, CLI or manual paths. |
| ADR-007 | Deferred | Zustand, SVG and Motion remain the intended client state and visualization stack. Phase 01 has one connectivity state and requires no UI design or visualization packages. Avoid database and container dependencies until measured needs justify them. |
| ADR-008 | Proposed | Compare identical task snapshots with isolated agent sessions and an explicit memory-off control. Persist the measured values and evidence, so savings can be recomputed. |
