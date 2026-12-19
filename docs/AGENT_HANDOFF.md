# Cross-agent handoff

## Latest checkpoint

Phase 02 local backend and control evidence are verified. The launcher searches the login keychain and receives item-not-found for all three keys. The matching entries are in the System keychain, where noninteractive password reads returned `errSecAuthFailed`. See [the checkpoint](../PROJECT_STATUS.md) and [the credential diagnosis](GENIFFY_INTEGRATION.md#credentials-and-process-inheritance).

## Done

- The starting Phase 01.5 checkout matched GitHub at `b59f541`. The backend adapter and read-only diagnostic are implemented. Typecheck, lint, tests, build, and browser connectivity passed.
- Codex reproduced the synthetic retry delay defect. Nullish coalescing still accepted invalid inputs. Numeric coercion plus clamping turned invalid input into valid-looking delays. Each attempt failed two tests. A nonnegative safe-integer guard passed all five tests. The decision is to accept whole nonnegative milliseconds without coercion and use 1,000 ms for invalid or absent values.
- An isolated OpenCode control fixed the fixture and passed all five tests with shared memory disabled. [Control conditions and evidence](TESTING.md#phase-02-handoff-and-control).
- The three read-only credential checks reproduced `not-configured`. An unauthenticated initialize request returned HTTP 401. The original OAuth MCP answered a task-cued briefing and search in its own memory, with zero results for the requested Synora evidence.

## Next

1. Make the existing credential entries available to the launcher in the login keychain. Verify every lookup and reject empty values before launching Codex. Start fresh clients and verify the Codex, OpenCode, and backend keys independently using the [read-only diagnostic](GENIFFY_INTEGRATION.md#credentials-and-process-inheritance). Discover authenticated MCP tools in both clients. Check current GitHub `main` and `PROJECT_STATUS.md` before reconciling the older provider briefing.
2. In Codex, brief and search for prior attempts in the authorized `synora` space. Save the synthetic bug findings, test-verified decision and done/next/broken handoff. Record provider refs and verify the saved source is available.
3. Start OpenCode with a clean copy of the two fixture files and the same prompt and model used in the control. Retrieve the prior work from Geniffy, edit the fixture and confirm all five tests pass. Record provider refs, step and call counts, elapsed time and any repeated attempts.
4. In Geniffy Review, have a human approve a pending synthetic skill. Demonstrate a separate stale-memory correction and verify both its new recall and old history. Save the sanitized acceptance evidence to the repository and Geniffy, and verify the pushed SHA.

## Broken or pending

The three authenticated diagnostics stopped before making a provider request. Dedicated MCP discovery, scoped context delivery, Review, correction, and the memory-on comparison are pending. The repository handoff is available while a save in the dedicated Geniffy space is blocked. Phase 03 and dashboard work remain gated.
