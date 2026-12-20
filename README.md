# Synora

**Shared project memory for coding agents · Buildathon 2026 PS-05, Path 2**

Synora helps a fresh coding agent recover a project's decisions, tested fixes, failed approaches, and next task from Geniffy. The application gives developers a local workbench for live memory search, task-cued briefings, source provenance, correction history, handoff activity, Review status, and measured evidence. Codex and OpenCode completed a genuine cross-agent synthetic fix in Phase 02. The newer Phase 03 handoff remains pending because OpenCode model access failed before a tool call.

## Run locally

Requirements: Node.js 22.18+, npm 10+, a Geniffy `synora` space, and existing limited credentials for the backend and each coding agent. Credentials belong in the process environment or an approved local secret store. The repository includes [`.env.example`](.env.example) with names only. The existing Synora launcher loads the local credentials; do not copy real values into this repository.

```sh
npm ci
npm run geniffy:check -- backend
npm run geniffy:check -- codex
npm run geniffy:check -- opencode
```

Run these in separate terminals that inherit the launcher environment:

```sh
npm run dev:api
```

```sh
npm run dev:web
```

Open **http://127.0.0.1:5173**. The API binds to `127.0.0.1:4310`; Vite proxies `/api` to it. `/api/health` proves API connectivity, while `/api/ui/status` separately checks authenticated Geniffy readiness. The three scoped checks verify named-space access and alternate-space denial without displaying keys. A missing key yields an explicit unconfigured state.

```sh
npm run typecheck
npm run lint
npm test
npm run build
# Install Playwright Chromium once, or set SYNORA_CHROMIUM_EXECUTABLE to local Chrome.
npx playwright install chromium
npm run test:e2e
node tests/e2e/phase05.mjs
npm audit
npm audit --omit=dev
```

The Phase 05 browser script defaults to Google Chrome at the macOS application path and can use `SYNORA_CHROMIUM_EXECUTABLE` on another installation. It uses Playwright and Chrome DevTools Protocol. See [Testing](docs/TESTING.md) for exact coverage and [Phase 05 evidence](docs/evidence/phase-05-acceptance.json) for sanitized results.

## What works

| Area | Capability and evidence type |
| --- | --- |
| Geniffy memory | Server-side scoped REST adapter in [geniffy.ts](apps/api/src/geniffy.ts); live list, search, detail, source, task-cued briefing, and read-only Review via [UI API](apps/api/src/ui-api.ts). Human-confirmed capture and correction require an explicit confirmation payload. |
| Coding agents | Codex and OpenCode previously used the dedicated Geniffy MCP connection and shared one synthetic handoff; [native evidence](docs/GENIFFY_INTEGRATION.md). Current agent process connectivity is **unverified** by the browser API. A configured key alone does not mark an agent connected. |
| Handoffs | [Local API](apps/api/src/handoff-api.ts) and SQLite [state machine](apps/api/src/handoffs.ts) validate Geniffy sources, recipient identity, ordered transitions, retry replay, and conflicting receipts. The existing Phase 03 handoff `f91d6c86…` is **pending** without an OpenCode receipt. |
| Workbench | Eight pages: Workspace, Memory, Agents, Tasks, Handoffs, Review, Activity, Settings. Live provider data, recorded evidence, planned features, and simulation are labeled separately. Task execution and fallback playback are simulations; they do not invoke coding agents. |
| Comparison | Both Phase 02 fixture runs passed 5/5. Memory off took **13.39 s**, memory on **20.12 s**: memory on was **6.73 s slower**, while recovering the prior source and two dead ends. [Method and raw evidence](docs/TESTING.md#phase-02-handoff-and-comparison). |
| Human control | A developer-authorized synthetic correction struck memory `41895`; replacement facts `42760` and `42761` are current. Space-wide `review_first` is false and no open finding is available for the approved per-finding test. No approval is claimed. |

## Architecture

```mermaid
flowchart LR
  C[Codex MCP] --> G[(Geniffy synora space)]
  O[OpenCode MCP] --> G
  W[React workbench] -->|same-origin /api/ui| A[Loopback Node API]
  A -->|limited backend key| G
  A --> L[(Local SQLite activity)]
  C -->|authenticated agent route| A
  O -->|authenticated agent route| A
  E[Recorded fixture evidence] -.-> W
```

Geniffy owns shared memories, sources, and correction history. SQLite holds only the local handoff activity index. The browser receives no credentials. The app's live source and recorded fixture evidence have separate labels. [Architecture details](docs/ARCHITECTURE.md).

## Submission and limitations

The [official rule book](https://www.buildathon.studio1hq.com/rulebook) now states **20 December 2026, 11:59 PM IST** as the extended submission deadline. It requires a working demo, public source, a README explaining Geniffy, a three-minute save → return → retrieve → continue video, and the developer feedback form. See the [demo script](docs/DEMO_SCRIPT.md) and [submission checklist](docs/SUBMISSION_CHECKLIST.md). The developer must confirm team registration, record and upload the video, complete the feedback form, and submit the portal form; Synora does not do those actions automatically.

The newer OpenCode receipt is blocked by `provider.free-limit` before native MCP retrieval. Human Review approval-first remains off and there is no genuine open finding. Automatic transcript capture, live agent orchestration, and public multiuser deployment are not implemented. The API intentionally binds to loopback and uses local agent keys; deployment needs a separate authentication, authorization, origin/CSRF, and storage design before the backend can be exposed publicly.

## Project records

[Project status](PROJECT_STATUS.md) · [Cross-agent handoff](docs/AGENT_HANDOFF.md) · [Requirements](docs/REQUIREMENTS.md) · [Buildathon compliance](docs/HACKATHON_COMPLIANCE.md) · [Testing](docs/TESTING.md) · [Geniffy integration](docs/GENIFFY_INTEGRATION.md)

Phase 01 started from an empty project directory. Third-party packages are listed in the npm manifests and lockfile.
