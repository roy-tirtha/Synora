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
