# Cross-agent handoff

## Latest checkpoint: Phase 01.5

The existing project directory now has a valid local `main` checkout tracking `origin/main`. All 32 published files matched local bytes before Git metadata was attached. In a loopback-capable run, the API and Vite started, direct and proxied `GET /api/health` returned HTTP 200 with Geniffy marked `not-integrated`, and the Chrome browser smoke passed after a response-body timing fix in `tests/e2e/health.mjs`. Typecheck, lint, 16 tests, and production build passed. See [the checkpoint](../PROJECT_STATUS.md) for the recorded base commit and commands. Do not start Phase 02 without developer authorization.

## Done

Phase 01 defines Synora as a Path 2 shared-memory workflow for PS-05. The source lives in `apps/api`, `apps/web`, and `packages/contracts`. Read [the checkpoint](../PROJECT_STATUS.md) for verification and remote state, [the registry](REQUIREMENTS.md) for scope and evidence, and [the Geniffy integration notes](GENIFFY_INTEGRATION.md) before adding a client.

The current API exposes only `GET /api/health` on loopback. The Vite placeholder consumes and validates that route. The runtime health contract marks Geniffy as pending. Contracts for the remaining domain are proposals and do not imply functioning integrations.

## Next

After Phase 02 authorization, use a developer-provisioned dedicated Geniffy project space. Verify explicit Geniffy MCP calls in Codex and OpenCode before writing the production memory adapter. Create a synthetic bug fixture with two observable failing approaches and a test-verified fix. Save the evidence and done/next/broken handoff with agent A. In a clean agent B session, use briefing and search to finish. Use the same fixture and task output criteria for the memory-off control.

Use provider Review and correction for the first demo. Add in-app controls only after validating access, scope and provider response behavior. Maintain sanitized transcript evidence and the matrix as each live check runs.

## Broken or pending

The Phase 01 session has no callable Geniffy MCP connection or scoped credential in its process environment. The developer must provision the space and keys through local secret setup and enable Review there. Exact account and installed-client behavior needs live verification. Organizer deadline time and any private form addenda remain unverified. Antigravity and Grok Build are present as apps, but native integrations and CLI capability are unqualified. Dashboard design requires explicit approval.
