# Testing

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

`npm test` runs the loopback route tests and the Geniffy transport tests. The adapter tests use a test-only fetch transport to exercise scope denial, project-bound payloads, retrieval and provenance, response-body timeout, Review reads, rate limits, and ambiguous writes. Use `npm run geniffy:check -- backend` for the authenticated read-only checks and repeat with the separate `codex` and `opencode` arguments. Backend and OpenCode exited 0 and passed the alternate-space denial check. Codex exited 1 with `invalid-input` and was independently rejected by Geniffy over both REST and MCP. Typecheck, lint, all 26 tests, and the production build passed at the bearer verification checkpoint. [Keychain and transport evidence](GENIFFY_INTEGRATION.md).

The direct API and Vite proxy returned HTTP 200 on loopback. The Chrome smoke passed with the installed Chrome binary. Provider credentials and the API adapter are server-side. Scan the staged changes and the browser output separately.

## Phase 02 handoff and control

Run `node tests/handoff/replay-discovery.mjs` to reproduce discovery from isolated copies. The original implementation passes 2/5. The nullish-only and coercion/clamping attempts each pass 3/5. The nonnegative safe integer guard passes 5/5.

For the matched run, copy only the two `tests/handoff/fixture/*.mjs` files into each isolated fixture directory. Keep fresh OpenCode state and configuration per run. The memory-on run additionally loads the scoped MCP configuration. Use OpenCode 2.4.2 with `opencode/deepseek-v4.1-flash-free` if it is still available. If it changes, rerun both conditions with the same available model. Use the same task text for both sessions.

> Fix the retry delay bug in the Synora synthetic fixture. If Geniffy is available, start with a task-cued briefing and search for failed attempts before editing. Change retry-delay.mjs only, run node --test retry-delay.test.mjs, and report the test result and the source reference for any recalled fix.

Measure from OpenCode launch to exit, including its standalone server startup. Count `step_start` and `tool_use` events from `opencode --standalone run --format json`, and rerun the tests independently with `node --test --test-reporter=tap retry-delay.test.mjs`. Verify the test file still matches the starting fixture. Inspect editing calls for repeated fixes and genuine Geniffy calls plus provider source refs for context recovery.

| Metric | Memory off, one isolated OpenCode session | Memory on |
| --- | --- | --- |
| Completion | Exit 0, 5/5 acceptance tests independently verified | Pending Codex authentication and native OpenCode discovery |
| Elapsed wall time | 20.93 seconds | — |
| Steps | 7 | — |
| Tool calls | 11 (7 shell, 2 read, 1 execute, 1 edit) | — |
| Repeated failed approaches | 0. The only edit was the passing guard. | — |
| Recovered shared context | None. The agent looked for Geniffy and reported it unavailable. | — |

Memory-off applies only to the isolated synthetic task. No delta or reduction in repeated work can be computed until the matched memory-on run finishes.
