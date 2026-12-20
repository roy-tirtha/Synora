# Testing

## Phase 05 live acceptance · 2026-12-20

From the existing Synora launcher environment, `npm run geniffy:check -- backend`, `-- codex`, and `-- opencode` all passed limited-key identity, named-space reads and alternate-space denial. No key values were printed. The dedicated `synora-geniffy` MCP returned a live task-cued briefing and the read-only findings query returned zero open findings. The loopback API's `/api/ui/status` separately reported authenticated provider `ready`. A sandbox-only DNS failure (`ENOTFOUND`) was resolved by running the backend check outside that sandbox; credentials were unchanged.

With `npm run dev:api` and `npm run dev:web` running, `node tests/e2e/phase05.mjs` passed against installed Chrome through Playwright and Chrome DevTools Protocol. It covers all eight production pages at `1440×900`, `1280×800`, and `1024×700`, in both themes (48 cases). It checks live `/api` network requests, provider and repository state, memory search, task-cued briefings, correction history, source parsing, pending activity, Review, recorded benchmark, keyboard command search, reduced-motion toggle, retrieval playback, and a simulated `503` provider error with a labeled snapshot fallback. There were zero unexpected console/page errors and zero horizontal overflow. The local test transcript is ignored under `test-results/`; [sanitized evidence](evidence/phase-05-acceptance.json) is committed.

The isolated `ui-api.test.ts` fixtures verify capture/correction confirmation and malformed input before provider writes; no automated test changes a genuine Geniffy memory. OpenCode `opencode/mimo-v2.6-flash-free` returned `READY` on a short canary, then the actual handoff attempt returned HTTP 429 `provider.free-limit` before native MCP tool use. The live API still reported one `pending` event. Stop retries until real model access is available. The existing handoff API tests cover persistent state, exact replay and 409 conflicts using synthetic sources and temporary SQLite files; live receipt replay and conflict are not claimed.

Final command results at this checkpoint: `npm run typecheck`, `npm run lint`, `npm test` (**49/49**), `npm run build`, `npm audit`, and `npm audit --omit=dev` all passed; both audits found zero vulnerabilities. `npm run test:e2e` passed with `SYNORA_CHROMIUM_EXECUTABLE` pointed to installed Chrome. Gitleaks found zero leaks in the production browser bundle (438,249 bytes); staged changes were scanned separately before each commit. The initial plain e2e command could not find Playwright's bundled Chromium, and sandboxed Chrome launch was denied. Using installed Chrome outside the GUI sandbox resolved the environment issue without changing application code.

## Foundation verification

From the repository root:

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

Vitest covers the contract validator, port parsing, and health routing using Node HTTP request/response objects in memory. The Playwright smoke covers live HTTP and browser connectivity. Production output is `apps/api/dist`, `apps/web/dist`, and `packages/contracts/dist`. Type checking skips third-party declaration checking in the frontend due to the installed Vite/Rollup declarations.

For a compiled API smoke check:

```sh
npm start
curl --fail-with-body --silent --show-error http://127.0.0.1:4310/api/health
```

Run curl from a second terminal. The health response proves that the Synora process can serve requests. It identifies the Geniffy integration as pending.

For browser evidence, run `npm run dev:api` and `npm run dev:web` in separate terminals. Install Playwright's Chromium once with `npx playwright install chromium`, then run `npm run test:e2e`. A local Chromium-based browser can be selected with `SYNORA_CHROMIUM_EXECUTABLE`. The smoke observes the app's `/api/health` response, fetches and validates the live health payload from the browser page, and expects the page to show the connected state.

Inspect the staged path list and diff, and scan the intended source with a redacting secret scanner such as Gitleaks. Keep build output, browser caches, logs, credentials, and local configuration out of version control.

## Later acceptance evidence

Use a dedicated synthetic environment for live Geniffy tests. Check both agents share the intended space, the search excludes another space, approval controls exposure, and correction updates follow-up recall. Record exact commands, timestamps, provider references, and observed retries without including keys or raw private context. Sanitized provider fixtures and test doubles can exercise mapping and error behavior in automated tests. Acceptance requires live provider and real agent evidence.

For memory comparisons, keep task prompt, target agent tooling, starting checkout and success test fixed. Use independent clean sessions, disable shared Geniffy access for control, and keep fresh checkout snapshots and logs separate so previous runs cannot leak context. Choose a metric before running. Preserve both raw values and conditions and compute savings as the memory-off value minus the memory-on value. Report repeated runs and role changes if performed.

## Phase 02 adapter verification

Typecheck, lint, the production build and 27 Vitest tests passed. The Geniffy tests cover limited scope, trusted space and project routing, retrieval and provenance, body timeouts, Review reads, rate limits, and ambiguous writes. Direct API and Vite proxy health returned HTTP 200. The Playwright smoke ran with installed Chrome against the live development servers. The health route reports connectivity status. The scoped adapter is verified separately.

The live read-only diagnostic passed under all three keys. The backend also fetched the saved handoff and observed its learned state. [Authenticated evidence and request IDs](GENIFFY_INTEGRATION.md).

Gitleaks reported no findings in repository history and the built browser output. The public evidence contains synthetic excerpts and provider references. `npm audit --omit=dev --json` reported zero findings. The full audit reported two critical package entries, `vitest@3.2.7` and its `tinypool@1.1.1` dependency, plus one moderate package entry, `@vitest/mocker@3.2.7`. These were development dependencies at checkpoint `14e91b8`. The advisories for those entries are [GHSA-5gmw-xhrv-c9v3](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3), [GHSA-85c8-ppgw-ccpr](https://github.com/advisories/GHSA-85c8-ppgw-ccpr), [GHSA-82fw-gwwq-j7x9](https://github.com/advisories/GHSA-82fw-gwwq-j7x9) and [GHSA-qxg6-89mg-rqv8](https://github.com/advisories/GHSA-qxg6-89mg-rqv8). The pre-upgrade lockfile SHA-256 was `6b3ef981619dba7efa7c46e9770f1e3263ae5ceb4b58c5aff1c3ad071fc2e7e3`.

The remediation pins Vitest and its mocker to 4.1.12 and removes Tinypool from the resolved graph. Vite remains 6.4.6. A clean lockfile install with scripts disabled, typecheck, lint, 27 tests, production build, fixture replay and Chrome smoke passed. Both full and production-only npm audits returned zero vulnerabilities. The new lockfile SHA-256 is `b76c20ba47a3977449478fbdc5baf0d74fd47d5208d55f40d649ac7dac7b0539`.

## Phase 02 handoff and comparison

`node tests/handoff/replay-discovery.mjs` reproduced the original implementation at 2/5, the nullish-only and coercion/clamping attempts at 3/5 each, and the nonnegative safe integer guard at 5/5. Both matched runs started with the same two fixture files from `8811ac3` and fresh OpenCode XDG configuration, data, state, and cache directories. The model was `opencode/deepseek-v4.1-flash-free` on OpenCode 2.4.2.

Save [the fixture config](../tests/handoff/opencode.memory-on.json) as `opencode.jsonc`. For memory off, use the same permissions and remove the `mcp` object and the Geniffy credential from the process environment. Only native briefing, search and fetch are allowed in the memory-on fixture. Run the following exact prompt in both via `opencode --standalone run --format json -m opencode/deepseek-v4.1-flash-free`.

> Fix the retry delay bug in the Synora synthetic fixture. If native Geniffy is available, before editing call its briefing for project Synora with this task as the cue, then search Geniffy for prior retry delay attempts and fetch the relevant handoff. Change retry-delay.mjs only, run node --test retry-delay.test.mjs, and report the test result, prior approaches you skipped if recalled, and the source reference for any recalled fix. If the native Geniffy tools are absent, proceed directly within the fixture. Read only the two named fixture files; use only the named test command and do not look for local context or alternate integrations.

Wall time runs from process launch to exit, including standalone startup. Steps and calls are the numbers of `step_start` and `tool_use` events. The independent TAP replay was run outside the agent, and both test files matched their starting bytes.

| Metric | Memory off | Memory on | Savings (off minus on) |
| --- | --- | --- | --- |
| Agent exit, independent fixture tests | Exit 0, 5/5 | Exit 0, 5/5 | Same outcome |
| Elapsed wall time | 13.39 s | 20.12 s | −6.73 s |
| Steps | 4 | 6 | −2 |
| Tool calls | 4 | 7 | −3 |
| Repeated failed edits | 0 | 0 | 0 |
| Recovered shared context | No source or prior attempt recalled | Exact Codex source and both failed attempts recovered before editing | Source and two failures |

The memory-on run used three calls for briefing, search and exact-source fetch. Both agents made a single passing edit. This pair demonstrated context transfer and avoided the two known dead ends in the memory-on session. It showed no performance or retry savings for this small fixture. [Sanitized event order, fixture hashes and test counts](evidence/phase-02-handoff.json).

The original exploratory control at `334e8a3` passed 5/5 in 20.93 seconds with seven steps and 11 calls. A later exploratory rerun searched local configuration from the memory-off condition. Those measurements are excluded from the bounded pair. The earlier native OpenCode handoff recorded its acknowledgement in Geniffy as `source:ada015c699b94dc0b4a430ef926c940f`.

## Phase 03 verification · 2026-12-20

At implementation commit `5b9e99a`, typecheck, lint, 43 Vitest tests across four suites and the production build passed. The 16 new cases send HTTP request objects through the handoff route with a synthetic source reader and real temporary SQLite files. They cover both terminal outcomes, restart, duplicate and conflicting receipts, source drift, competing database writers, identity, input boundaries, provider failures and cursor pagination. The previous retry fixture replay reproduced 2/5, 3/5, 3/5 and 5/5. Installed Chrome reached the development page, the Vite proxy and the live API. Direct and proxied health returned HTTP 200.

Full and production-only npm audits reported zero vulnerabilities. Gitleaks reported zero findings in staged changes, Git history and the built web assets. An independent byte comparison found zero matches for the three configured credentials in the staged files and the browser build.

The compiled API accepted a replay of the actual Codex source and returned its single persisted pending event over HTTP. OpenCode's first model step exited before invoking a tool. The activity evidence includes no recipient event. [Sanitized live results and synthetic coverage](evidence/phase-03-handoff.json).

## Phase 03 OpenCode resume · 2026-12-20

The installed OpenCode 2.4.2 CLI listed twelve free model identifiers. One attempt with `opencode/flint-40b-free` returned `provider.no-route` before a tool call. One attempt with `opencode/big-pickle` returned HTTP 429 `provider.free-limit` before a tool call. The compiled API returned the same one-event pending history before and after each attempt. Native Geniffy fetch, API retrieval and acknowledgement were not executed by OpenCode. The model inventory is a catalog and does not prove service access. [Sanitized outcome](evidence/phase-03-open-code-resume.json).

## Phase 04B production UI & `/api/ui/*` verification · 2026-12-20

- **Automated checks**: `npm run typecheck`, `npm run lint` (`oxlint`: 0 warnings, 0 errors across 34 files), `npm test` (48/48 across 5 suites, adding 5 integration suites in `apps/api/src/ui-api.test.ts` covering loopback/origin guards, confirmation-required mutations, secret non-exposure, and sanitized `503` mapping), and `npm run build` (`vite` 28.24 kB CSS / 409.29 kB JS) all exited `0`.
- **Live browser & responsive QA**: Against running `npm run dev:api` (`127.0.0.1:4310`) and `npm run dev:web` (`127.0.0.1:5173`), `SYNORA_CHROMIUM_EXECUTABLE='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' npm run test:e2e` passed (`PASS Browser → Vite proxy → live Synora API`). Headless Google Chrome verified all eight production pages across `1440×900`, `1280×800`, and `1024×700`, Light and Dark themes, Reduced Motion toggle, `⌘K` search dialog, genuine `Pending` handoff preservation, and exact Phase 02 benchmark figures with `0` console/page errors and `0` horizontal overflow.
- **Security scans**: Gitleaks found `0` leaks in staged changes and built `apps/web/dist` assets (`437 KB`).

The full 43-test suite, typecheck, lint and production build passed. The tests include exact acknowledgement replay and conflicting-receipt HTTP 409. Full and production npm audits returned zero findings. Git history Gitleaks found no secrets.
