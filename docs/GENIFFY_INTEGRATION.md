# Geniffy integration

Phase 02 uses Geniffy REST from the Node backend and explicit Streamable HTTP MCP calls from coding agents. The [public OpenAPI spec](https://api.geniffy.com/v1/openapi.json) returned HTTP 200 (Geniffy API 1.0.0). An MCP initialize call at `https://api.geniffy.com/mcp` without credentials returned HTTP 401. The developer reported an earlier Codex-key REST briefing containing five initial memories in `synora`. Authenticated requests in this checkpoint remain blocked.

## Credentials and process inheritance

The dedicated `synora` space already exists. Keep using the three existing limited credentials, one per client. The process checks reported all four variables absent in login, non-login, and elevated commands. The Ghostty process chain reached a Codex binary launched from zsh. macOS reported the four variables absent in that binary's launch-time environment. Shell-child filtering cannot restore values that were absent when Codex started. The inspected user and project config files did not declare a shell-environment policy.

Load the existing exports from the approved local secret setup in the terminal that will launch the clients. Exit the already-running Codex CLI, then start a fresh `codex` from that same terminal and resume the saved conversation. This is a launcher change. It requires neither a secret in `config.toml` nor a broad shell-policy override. Launch OpenCode and the backend check from environments holding their own scoped keys. If a newly launched Codex later sees the variables at launch but its child commands do not, inspect the effective managed shell policy and its allowlist before changing it. [Codex configuration](https://developers.openai.com/codex/config-basic), [Geniffy space-limited keys](https://docs.geniffy.com/keys-and-spaces).

Run the read-only check from Synora's root with `npm run geniffy:check -- backend`, then `codex` and `opencode` as separate values for the same argument. It reports only statuses, counts, and vendor request IDs. It requires `GET /v1/me` to report `limited: true`, checks the configured space with a data-plane read, then expects HTTP 403 from a read explicitly targeted at an alternate space. That read creates no space. Distinct successful REST checks qualify the three keys independently. Native client authentication still requires agent-side discovery and calls.

## Agent configuration

Use the built-in clients' native MCP transport without enabling automatic transcript capture for this fixture. Space-limited bearer keys route to their own space implicitly. Verify the REST scope of each key before launching its client. Session configuration references the environment variable by name.

**Codex.** Pass the following flags at launch or configure an equivalent named Streamable HTTP server in the trusted project config. `codex mcp get synora-geniffy` with these flags resolved the expected transport and environment reference locally. The Geniffy Codex plugin is installed and its personal OAuth connection is signed out. The scoped MCP connection below is independent of plugin sign-in. [Geniffy Codex docs](https://docs.geniffy.com/mcp/codex).

```sh
codex -c 'mcp_servers.synora-geniffy.url="https://api.geniffy.com/mcp"' \
      -c 'mcp_servers.synora-geniffy.bearer_token_env_var="GENIFFY_CODEX_KEY"'
```

**OpenCode 2.** Use [the memory-on config](../tests/handoff/opencode.memory-on.json) as `opencode.json` in the isolated memory-on fixture directory. The installed OpenCode CLI generated the same nested server and header-reference shape. `mcp list` with the key unset reported no configured servers in the isolated probe. Authentication and live tool discovery remain unverified. Keep the control fixture directory free of the MCP config and launch the two runs with isolated data and state directories. [Geniffy OpenCode docs](https://docs.geniffy.com/mcp/opencode), [OpenCode MCP docs](https://opencode.ai/docs/mcp-servers/).

## Backend adapter and evidence

[GeniffyClient](../apps/api/src/geniffy.ts) binds a verified limited credential and trusted space at construction, validates provider payloads, caps response size, and bounds the whole fetch, including response body reads. The adapter preserves provider IDs, status, request ID, source metadata, reported dates, and quotes without inferring an agent, timestamp, or approval. Read errors surface safe local codes. Timed-out or malformed writes yield an unknown-outcome error. Reconcile those with the provider before resubmitting. Reuse the same external ID for the same note. Accepted notes and correction responses require a follow-up lookup to verify learning.

| Operation | Backend contract | Evidence in this checkpoint |
| --- | --- | --- |
| Briefing | `POST /v1/briefing` | Earlier five-memory result reported by the developer. Current CLI stopped at missing configuration. |
| Search, memory list, fetch | `POST /v1/search`, `GET /v1/memories`, `GET /v1/memories/{id}`, `GET /v1/sources/{id}/text` | Local transport tests cover search, list, exact source pages and provenance. Awaiting a live response. |
| Remember | `POST /v1/memories`, source status under `/v1/sources/{id}` | Local transport test covers the request and asynchronous acknowledgement. No new live memory verified. |
| Learned skills and sessions | `GET /v1/skills`, `GET /v1/sessions` | Public schema inspected. Authenticated availability and actual counts pending. |
| Correct | `PATCH /v1/memories/{id}` | Local transport tests cover request mapping and unknown outcome. Stale-memory retirement and replacement recall pending. |
| Review and findings | `GET /v1/review`, `GET /v1/findings` | Read-only client. Plan access, approval-first setting, pending skill, approval, and recall pending. |
| Native MCP schemas | `tools/list` after MCP initialization | Installed client config exercised locally, raw initialize denied without a credential. Authenticated schemas pending in both clients. |

Read-only Review and human decisions follow the provider's workflow. A human enables **Approve everything first** in the dedicated memory, checks the synthetic learning, and approves in Geniffy. A manual note and a pending learned skill are different records. Correct a separate synthetic memory after recording its original reference, then search for the replacement and verify the original is retired. [REST API](https://docs.geniffy.com/api), [MCP tools](https://docs.geniffy.com/mcp/tools), [Review](https://docs.geniffy.com/recall/review), [Correction](https://docs.geniffy.com/correct-and-forget).
