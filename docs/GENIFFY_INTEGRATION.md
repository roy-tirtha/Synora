# Geniffy integration

Phase 02 uses Geniffy REST from the Node backend and explicit Streamable HTTP MCP calls from coding agents. The [public OpenAPI spec](https://api.geniffy.com/v1/openapi.json) returned HTTP 200 (Geniffy API 1.0.0). An MCP initialize call at `https://api.geniffy.com/mcp` without credentials returned HTTP 401. The developer reported an earlier Codex-key REST briefing containing five initial memories in `synora`. Current authenticated requests against the dedicated space remain blocked.

## Credentials and process inheritance

On 2026-12-19, the active command environment and a diagnostic child launched through `~/.local/bin/synora` had `GENIFFY_SPACE` set to the expected space. `GENIFFY_CODEX_KEY`, `GENIFFY_OPENCODE_KEY`, and `GENIFFY_BACKEND_KEY` were empty in the command environment. The launcher probe confirmed that none had a nonempty value at the Codex exec boundary without starting another Codex session.

The launcher pins the login keychain. Each `security find-generic-password` lookup returned exit 44, item not found. An exact account and service metadata query found each matching generic-password item in `/Library/Keychains/System.keychain`. A noninteractive macOS Security framework read of those items returned `errSecAuthFailed` (`-25293`) for all three. The launcher uses `export NAME="$(...)"`, which returns the export status and lets it print a success message after a failed lookup.

Using Keychain Access, make the three existing generic-password entries available in the login keychain to the launching user. Preserve account `synora` and the service names `synora-geniffy-codex`, `synora-geniffy-opencode`, and `synora-geniffy-backend`. In the local launcher, assign each lookup result before exporting, exit on lookup failure or an empty result, and report success after all three checks. Start a fresh Codex with the launcher after correcting the entries. Launch OpenCode and run the backend check from environments holding their own scoped keys. [Codex configuration](https://developers.openai.com/codex/config-basic), [Geniffy space-limited keys](https://docs.geniffy.com/keys-and-spaces).

Run the read-only check from Synora's root with `npm run geniffy:check -- backend`, then `codex` and `opencode` as separate values for the same argument. All three exited 1 during `verify-connection` with `not-configured`, before a provider request. The diagnostic requires `GET /v1/me` to report `limited: true`, checks the configured space with a data-plane read, then expects HTTP 403 from a read explicitly targeted at an alternate space. That read creates no space. Distinct successful REST checks qualify the three keys independently. Native client authentication still requires agent-side discovery and calls.

## Agent configuration

Use the built-in clients' native MCP transport without enabling automatic transcript capture for this fixture. Space-limited bearer keys route to their own space implicitly. Verify the REST scope of each key before launching its client. Session configuration references the environment variable by name.

**Codex.** Pass the following flags at launch or configure an equivalent named Streamable HTTP server in the trusted project config. The launcher already supplies the correct URL and bearer environment reference. An initialize POST with `Content-Type: application/json` and `Accept: application/json, text/event-stream` returned HTTP 401 without authorization. The accessible bearer token is the dependency for dedicated initialization and subsequent tool discovery. [Geniffy Codex docs](https://docs.geniffy.com/mcp/codex), [Codex config reference](https://learn.chatgpt.com/docs/config-file/config-reference).

```sh
codex -c 'mcp_servers.synora-geniffy.url="https://api.geniffy.com/mcp"' \
      -c 'mcp_servers.synora-geniffy.bearer_token_env_var="GENIFFY_CODEX_KEY"'
```

The original `geniffy` plugin descriptor declares only the URL, so Codex uses its default OAuth flow. Its `briefing(project: "synora")`, memory list, and search succeeded with zero relevant records. Geniffy uses `project` to filter within the OAuth memory. A space-limited API key selects the dedicated space. The read-only responses leave the original workspace's Personal or team identity unverified. [Geniffy key and space routing](https://docs.geniffy.com/keys-and-spaces), [Geniffy teams](https://docs.geniffy.com/teams).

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
