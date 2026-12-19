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

On 2026-12-19 the developer inspected the dashboard and found 67 memories and five sources in the `synora` API end-user space. Skills → Review displayed Personal. The selector offered Personal and Create a team. No dedicated Review controls were visible for the API space. These counts describe the inspection before the correction.

The public OpenAPI 1.0.0 schema exposes `review_first` only in the Review response. The scoped `GET /v1/review` confirmed false (request `eb91c5e8-fda9-480d-a976-417a80887587`). Its six waiting items included the already-live skill 3138. Queue membership alone cannot prove that recall was withheld. We found no documented API or SDK setting to enable approval-first for this end-user space. Geniffy documents the toggle in workspace Review. Availability of another supported configuration path would require provider confirmation. [Live schema](https://api.geniffy.com/v1/openapi.json), [Review guide](https://docs.geniffy.com/recall/review).

| Supported operation | Human decision and evidence |
| --- | --- |
| Read session learning with `GET /v1/review`, decide with `POST /v1/lessons/{id}/review` | A person can approve or reject a specific lesson using a key and the intended space. Approving an already-live skill records a decision after exposure. |
| Read pending cross-session proposals with `GET /v1/findings`, decide with `POST /v1/findings/{id}/decide` | A person can approve or reject a proposal before it is installed as a skill. Geniffy reserves the decision for the person. |

The developer approved the **per-finding test plan** on 2026-12-19. The project query returned zero findings (request `007adba0-ba71-48ce-861e-0d00bdd0aba4`). A second space-wide MCP read for open skill findings returned zero with no next-run time. When a genuine synthetic candidate appears, record its ID, proposal and source, check its absence from active skills and both clients’ skill recall, then present that item for a human decision. After approval, record the decided finding and installed skill, and verify recall in Codex and OpenCode. The plan approval authorizes no item decision. The original space-wide gate stays open. [Documented agent and human roles](https://docs.geniffy.com/recall/review), [scoped decision operations](https://docs.geniffy.com/api/skills).

### Verified synthetic correction

The developer explicitly approved correcting memory `41895`. The backend verified the limited key, alternate-space denial and original source ID before one scoped `PATCH /v1/memories/41895`. Geniffy acknowledged `corrected: true`, `already_marked: false`, request `91357240-4e20-4b2a-8d06-623b5c102ea3`, and created correction source `43f72a2dc18e4fd08f69ffef67e31893` at 17:25:25 UTC on 2026-12-19.

The original status changed from `superseded` to `struck`. Its detail retained the original quote “so an explicit zero selected 1000 ms” and a struck history entry. Scoped search request `ced80489-73ae-4aab-b9fb-547e47411438` returned current memories `42760` (zero remains 0 ms) and `42761` (1,000 ms applies only to invalid or absent input), both linked to the new correction source. The old ID was absent from the search results. Independent native Codex search also returned both replacement IDs. [Correction API](https://docs.geniffy.com/api/memories).
