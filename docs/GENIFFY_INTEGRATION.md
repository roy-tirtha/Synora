# Geniffy integration

The Node adapter uses Geniffy REST. Codex and OpenCode use native Streamable HTTP MCP. The limited credentials select the Geniffy space `synora`. The case-sensitive project label inside that space is `Synora`. The [public API specification](https://api.geniffy.com/v1/openapi.json) documents the REST surface.

## Scoped credentials

On 2026-12-19 all three inherited keys were present and distinct. All three passed the named-space data-plane read and received HTTP 403 from the explicit `synora-scope-control` read. The alternate-space request creates no space. The corrected Codex bearer passed using the existing launcher setup.

| Credential | `GET /v1/me` confirmed `limited: true` | Alternate-space denial request ID |
| --- | --- | --- |
| Codex | `460e3ea3-bb72-4a21-a1e8-78a12661ca59` | `6391c7b0-d29e-423a-a628-a36f1eaf1d71` |
| OpenCode | `f0d54c72-526c-4f30-8bdb-64e6d880b1b4` | `e9035a91-04bd-4558-8bed-2b1698f52e2c` |
| Backend | `816b9c08-2e69-4b45-90e3-9af554885f4a` | `04a542bb-926e-4ba7-b685-4ca6d38ecd5f` |

From the existing launcher, run `npm run geniffy:check -- backend` and repeat with `codex` and `opencode`. Each invocation checks briefing, search, list and detail, skills, sessions, Review, and findings. Scoped credentials remain in the launcher environment. [Key and space routing](https://docs.geniffy.com/keys-and-spaces).

## Native coding clients

| Client | Mode | Observed evidence |
| --- | --- | --- |
| Codex 0.179.0 | Native MCP via `synora-geniffy` | The active session exposed 15 dedicated tools. Task-cued briefing returned five project memories. A previous-attempt search preceded capture, and `remember` returned source `3ab43137d5c04e6dbb358916b5d9c98c`. Geniffy subsequently reported it learned. The catalog exposed `correct`, whose invocation required an approval the session did not support. |
| OpenCode 2.4.2 | Native MCP via `synora-geniffy` | Standalone server logs reported the connection with 15 tools. Fresh runs completed native briefing, search and source fetch before editing the synthetic fixture. The initial run also wrote acknowledgement source `ada015c699b94dc0b4a430ef926c940f`. The fixture-only matched run cited the Codex source and skipped both observed dead ends. |

The Codex launcher points `mcp_servers.synora-geniffy.url` to `https://api.geniffy.com/mcp` and references `GENIFFY_CODEX_KEY` through `bearer_token_env_var`. The dedicated server's scoped bearer selects the space. Use `project: "Synora"` when the tool accepts a project argument. [Codex configuration](https://learn.chatgpt.com/docs/config-file/config-reference), [Geniffy MCP tools](https://docs.geniffy.com/mcp/tools).

For OpenCode, copy [the fixture configuration](../tests/handoff/opencode.memory-on.json) into the isolated fixture as `opencode.jsonc`. It uses a reference to `GENIFFY_OPENCODE_KEY`, direct MCP tools and the legacy handshake that supports the provider's MCP `2025-11-25` revision. A fresh `opencode --standalone mcp list` printed “No MCP servers configured” while the server was still starting. The same process subsequently logged a connected catalog, and fresh `run` sessions called the tools successfully. Agent calls and the catalog log are the verification evidence. [OpenCode MCP configuration](https://opencode.ai/docs/mcp-servers/).

## Backend adapter

[GeniffyClient](../apps/api/src/geniffy.ts) validates the configured space, project label and provider data, bounds request and body reads, and preserves provenance. `GENIFFY_SPACE` sets the space routing header and `GENIFFY_PROJECT` selects the project label for briefing, notes, skills, sessions, Review and findings. The default label for `synora` is `Synora`. With the old lowercase project filter the live skills and Review reads omitted the learned handoff skill `3138`. The corrected label returned it through the backend. Raw search remains within the scoped space.

The backend verified the Codex source status as `learned` and fetched the exact source containing the handoff marker. Source fetch request `142d3427-039b-4943-acc2-6931a925fd74` returned both failed approaches as well as the marker. The adapter exposes manual note capture and correction. Ambiguous write failures require follow-up by source reference or external ID before resubmitting. The live handoff used native MCP for its writes.

## Human Review and correction

The dedicated space reported `review_first: false` in request `584b30b9-6581-4ab6-87b3-16e985951330`. Skill `3138` was already live, with no reviewer timestamp, because it was learned while approval-first was off. The scoped key reached an API end-user space. Geniffy documents **API → End users** (Spaces) for selecting that space and **Skills → Review** for human review. Whether the account’s UI exposes Review and its toggle inside the selected API space is unverified. The documented public REST API exposes the Review read and individual skill decisions, with no documented write for the approval-first setting. To prove gating, enable it in the same space and confirm `review_first: true` through the scoped read before saving a fresh synthetic skill. Record its absence from active recall, then the human approval and its appearance in recall. [Geniffy Review](https://docs.geniffy.com/recall/review), [API spaces](https://docs.geniffy.com/keys-and-spaces), [REST Review](https://docs.geniffy.com/api/skills).

The developer authorized the explicit correction of synthetic memory [41895](https://geniffy.com/app/memories?focus=41895). Geniffy had already superseded the old assertion during normal learning. Direct fetch still returned the original quote in history, and the follow-up search returned current learned memory `41941` from OpenCode’s acknowledgement without returning `41895` as an active memory. The dedicated Codex MCP call reported that it required approval and the session's policy could not grant it. Explicit human correction and the corresponding follow-up recall remain open. [Geniffy correction](https://docs.geniffy.com/correct-and-forget).
