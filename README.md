# Synora

Synora is a shared project memory and handoff layer for coding agents. It is Tirtha Roy's Buildathon 2026 entry for PS-05, Shared Memory for Coding Agents, on Path 2.

## Phase 01 foundation

The runnable scaffold serves an unstyled React connectivity page and a Node.js HTTP health endpoint. The health response reports API liveness and Geniffy as `not-integrated`. [Geniffy integration](docs/GENIFFY_INTEGRATION.md) documents the [scoped backend adapter](apps/api/src/geniffy.ts), read-only credential diagnostics, and Codex and OpenCode MCP configuration. The health route reports browser-to-API connectivity. The scoped adapter has its own authenticated verification.

Use Node.js 22.18+ and npm 10+. From the repository root:

```sh
npm ci
npm run dev:api
```

In a second terminal:

```sh
npm run dev:web
```

Open http://127.0.0.1:5173. When the API is running, the page displays **Synora API connected.** The API listens on loopback at port 4310 by default. Copy `.env.example` to `.env` if you need to change the API port. Restart both processes after changing it.

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

See [Testing](docs/TESTING.md) for the Playwright smoke check and compiled API startup. A deployment that serves the built web assets needs to forward `/api` to the backend on the same origin.

## Phase 02 shared-memory proof

Codex saved a tested retry-delay fix, two failed attempts and a continuation note in the scoped Synora space. A fresh OpenCode session retrieved the same provider source and passed all five tests. The matched memory-on run recovered the prior work and took 6.73 seconds longer than the memory-off run. The human-authorized synthetic correction is verified. Human Review awaits a pending skill finding in the scoped space. [Integration](docs/GENIFFY_INTEGRATION.md), [comparison](docs/TESTING.md#phase-02-handoff-and-comparison), [sanitized events](docs/evidence/phase-02-handoff.json).

## Project documentation

- [Implementation checkpoint](PROJECT_STATUS.md) and [agent handoff](docs/AGENT_HANDOFF.md)
- [Development instructions](AGENTS.md) and [phase plan](docs/DEVELOPMENT_PLAN.md)
- [Requirements registry](docs/REQUIREMENTS.md) and [Buildathon traceability](docs/HACKATHON_COMPLIANCE.md)
- [Architecture](docs/ARCHITECTURE.md), [shared contracts](packages/contracts/src/index.ts), and [decision record](docs/DECISIONS.md)

Phase 01 started from an empty project directory. Third-party packages are listed in the npm manifests and lockfile.
