# Cross-agent handoff

## Latest checkpoint

Phase 02 has live read-only backend and OpenCode-key evidence. All three login Keychain entries matched the inherited values. Geniffy returned HTTP 401 to the dedicated Codex bearer on REST and `invalid_token` during MCP initialize. See [the checkpoint](../PROJECT_STATUS.md) and [the credential diagnosis](GENIFFY_INTEGRATION.md#credentials-and-process-inheritance).

## Done

- The starting Phase 01.5 checkout matched GitHub at `b59f541`. The backend adapter and read-only diagnostic are implemented. Typecheck, lint, tests, build, and browser connectivity passed.
- Codex reproduced the synthetic retry delay defect. Nullish coalescing still accepted invalid inputs. Numeric coercion plus clamping turned invalid input into valid-looking delays. Each attempt failed two tests. A nonnegative safe-integer guard passed all five tests. The decision is to accept whole nonnegative milliseconds without coercion and use 1,000 ms for invalid or absent values.
- An isolated OpenCode control fixed the fixture and passed all five tests with shared memory disabled. [Control conditions and evidence](TESTING.md#phase-02-handoff-and-control).
- Backend and OpenCode passed the REST checks in `synora` and each received HTTP 403 for the alternate-space read. Direct MCP discovery returned 15 tools for each of those two keys. The OpenCode bearer also completed a task-cued briefing and search over MCP. Codex parsed the documented dedicated config, but its own bearer failed validation.
- Review reads returned two waiting items and approval-first was off. Human Review and correction evidence are pending.

## Next

1. Update the login Keychain item `synora-geniffy-codex` for account `synora` with a Codex API key limited to `synora`. Start a fresh launcher session, verify the Codex key with the [read-only diagnostic](GENIFFY_INTEGRATION.md#credentials-and-process-inheritance), and verify native Codex discovery. Confirm OpenCode's native config discovery with its own key. Check current GitHub `main` and `PROJECT_STATUS.md` before reconciling the provider briefing.
2. In Codex, brief and search for prior attempts in the authorized `synora` space. Save the synthetic bug findings, test-verified decision and done/next/broken handoff. Record provider refs and verify the saved source is available.
3. Start OpenCode with a clean copy of the two fixture files and the same prompt and model used in the control. Retrieve the prior work from Geniffy, edit the fixture and confirm all five tests pass. Record provider refs, step and call counts, elapsed time and any repeated attempts.
4. In Geniffy Review, have a human enable approval-first and approve a pending synthetic skill. Demonstrate a separate stale-memory correction and verify both its new recall and old history. Save the sanitized acceptance evidence to the repository and Geniffy, and verify the pushed SHA.

## Broken or pending

The Codex credential failed provider authentication. Native client catalogs, Codex save, cross-agent recall, Review approval, correction, and the memory-on comparison remain pending. This repository records the handoff while the dedicated Codex session is blocked. Phase 03 and dashboard work remain gated.
