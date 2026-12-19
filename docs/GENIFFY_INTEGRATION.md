# Geniffy integration

Phase 02 uses Geniffy REST from the Node backend and explicit Streamable HTTP MCP calls from coding agents. The [public OpenAPI spec](https://api.geniffy.com/v1/openapi.json) returned HTTP 200 (Geniffy API 1.0.0). The backend and OpenCode keys passed live read-only checks against `synora`. Geniffy rejects the dedicated Codex bearer.

## Credentials and process inheritance

On 2026-12-19, all three key variables were nonempty and distinct in the command environment, and `GENIFFY_SPACE` matched `synora`. Exact reads from the login Keychain succeeded outside the command sandbox. Each matched its inherited value under account `synora`. The Codex value failed the documented API-key prefix check. This is the same credential the fail-fast launcher exports. The earlier Keychain loading failure is recorded at `40c7fa3`. [Geniffy keys and spaces](https://docs.geniffy.com/keys-and-spaces).

Run the read-only check from Synora's root with `npm run geniffy:check -- backend`, then `codex` and `opencode` as separate arguments. It requires `GET /v1/me` to report `limited: true`, checks the configured space with a data-plane read, then expects HTTP 403 from a read targeted at an alternate space. That read creates no space.

| Credential | `geniffy:check` | Direct MCP with the same bearer |
| --- | --- | --- |
| Backend | Exit 0. Limited, `synora` HTTP 200, alternate space HTTP 403. Briefing, search, list, fetch, skills, sessions, Review and findings passed. | Initialize HTTP 200 with MCP `2025-11-25`, initialized notification HTTP 202, and `tools/list` HTTP 200 with 15 tools. |
| OpenCode | Exit 0. Same scope and read results under its own key. | Same handshake and 15 tools. A task-cued briefing returned five memories and search succeeded. |
| Codex | Exit 1, `invalid-input` before transport. A direct `GET /v1/me` returned HTTP 401. | Initialize HTTP 401 with `invalid_token` in the authentication challenge. Discovery requires a successful initialize. |

Sandboxed commands could not resolve `api.geniffy.com`. The network-enabled checks distinguish that transport error from the live HTTP responses above. Direct MCP used HTTPS and the documented bearer header. Both accepted catalogs omitted a `space` argument, as expected for scoped keys. The Codex failure is token validity before scope evaluation. [Geniffy Streamable HTTP and bearer keys](https://docs.geniffy.com/mcp/other-clients).

## Agent configuration

Use the built-in clients' native MCP transport without enabling automatic transcript capture for this fixture. Space-limited bearer keys route to their own space implicitly. Verify the REST scope of each key before launching its client. Session configuration references the environment variable by name.

**Codex.** The launcher supplies the documented URL and bearer environment reference. Codex CLI 0.179.0 resolved these flags to an enabled Streamable HTTP server using `GENIFFY_CODEX_KEY`, with no overriding Authorization header. Replace only the rejected login Keychain entry `synora-geniffy-codex` under account `synora` with a dedicated key limited to `synora` and start a fresh launcher session. Verify native discovery and a task-cued call in that session. [Geniffy Codex docs](https://docs.geniffy.com/mcp/codex), [Codex config reference](https://learn.chatgpt.com/docs/config-file/config-reference).

```sh
codex -c 'mcp_servers.synora-geniffy.url="https://api.geniffy.com/mcp"' \
      -c 'mcp_servers.synora-geniffy.bearer_token_env_var="GENIFFY_CODEX_KEY"'
```

The dedicated server uses the bearer from the launcher. A space-limited API key selects the memory space. The `project` argument filters records within the selected space. [Geniffy key and space routing](https://docs.geniffy.com/keys-and-spaces), [MCP tools](https://docs.geniffy.com/mcp/tools).

**OpenCode 2.** Use [the memory-on config](../tests/handoff/opencode.memory-on.json) as `opencode.json` in the isolated memory-on fixture directory. The OpenCode key qualified for direct MCP discovery and read-only calls. Native `opencode --standalone mcp list` reported no servers with the fixture config, the isolated global config, and the CLI-generated registration. Verify client config discovery before running the memory-on comparison. Keep the control directory free of the MCP config and give both runs isolated data and state directories. [Geniffy OpenCode docs](https://docs.geniffy.com/mcp/opencode), [OpenCode MCP docs](https://opencode.ai/docs/mcp-servers/).

## Backend adapter and evidence

[GeniffyClient](../apps/api/src/geniffy.ts) binds a verified limited credential and trusted space at construction, validates provider payloads, caps response size, and bounds the whole fetch, including response body reads. The adapter preserves provider IDs, status, request ID, source metadata, reported dates, and quotes without inferring an agent, timestamp, or approval. Read errors surface safe local codes. Timed-out or malformed writes yield an unknown-outcome error. Reconcile those with the provider before resubmitting. Reuse the same external ID for the same note. Accepted notes and correction responses require a follow-up lookup to verify learning.

| Operation | Backend contract | Evidence in this checkpoint |
| --- | --- | --- |
| Briefing | `POST /v1/briefing` | Backend and OpenCode each returned five memories. |
| Search, memory list, fetch | `POST /v1/search`, `GET /v1/memories`, `GET /v1/memories/{id}`, `GET /v1/sources/{id}/text` | Live search, list, and memory fetch passed with source metadata. Exact source-page fetch is covered by local transport tests. |
| Remember | `POST /v1/memories`, source status under `/v1/sources/{id}` | Local transport test covers the request and asynchronous acknowledgement. No new live memory verified. |
| Learned skills and sessions | `GET /v1/skills`, `GET /v1/sessions` | Both authenticated reads succeeded and returned zero records. |
| Correct | `PATCH /v1/memories/{id}` | Local transport tests cover request mapping and unknown outcome. Stale-memory retirement and replacement recall pending. |
| Review and findings | `GET /v1/review`, `GET /v1/findings` | Read-only calls succeeded. Review returned two items, both waiting, with approval-first off. Item type and approval evidence remain pending. |
| MCP schemas | `tools/list` after MCP initialization | Direct backend and OpenCode bearer probes discovered 15 tools each. Native Codex and OpenCode tool catalogs remain unverified. |

Read-only Review and human decisions follow the provider's workflow. A human enables **Approve everything first** in the dedicated memory, checks the synthetic learning, and approves in Geniffy. A manual note and a pending learned skill are different records. Correct a separate synthetic memory after recording its original reference, then search for the replacement and verify the original is retired. [REST API](https://docs.geniffy.com/api), [MCP tools](https://docs.geniffy.com/mcp/tools), [Review](https://docs.geniffy.com/recall/review), [Correction](https://docs.geniffy.com/correct-and-forget).
