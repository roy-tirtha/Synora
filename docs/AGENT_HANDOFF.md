# Cross-agent handoff

## Done

- Resumed from `8811ac3`. All three existing limited keys now authenticate, read `synora`, and receive HTTP 403 for the alternate-space control. The native Codex and OpenCode clients both used the dedicated provider. Backend project filtering now uses the case-sensitive `Synora` label.
- Codex captured the tested decision, the two failed fixes, and the done/next/broken fixture handoff in Geniffy source `3ab43137d5c04e6dbb358916b5d9c98c`. A fresh OpenCode run retrieved the exact source and skipped the two failed approaches before applying the passing guard. OpenCode saved acknowledgement source `ada015c699b94dc0b4a430ef926c940f`. The backend independently verified the Codex source was learned and retrievable.
- The bounded memory-off and memory-on runs both passed 5/5. Memory off used 13.39 seconds, four steps, and four calls. Memory on used 20.12 seconds, six steps, and seven calls, and recovered both failed fixes and their source. [Comparison and evidence](TESTING.md#phase-02-handoff-and-comparison).
- Typecheck, lint, 27 Vitest tests, production build, direct API and Vite proxy health, Chrome smoke, and Gitleaks checks passed. Vitest 4.1.12 cleared both full and production npm audits. [Verification](TESTING.md#phase-02-adapter-verification).

- The developer-approved scoped REST correction struck memory 41895. Both replacement facts are current in REST and MCP search.

## Next

Carry out the approved per-finding test when a genuine pending synthetic skill proposal appears in `synora`. Establish pre-approval absence, obtain the human’s decision on that specific item, and verify post-decision recall in both clients. [Evidence and procedure](GENIFFY_INTEGRATION.md#human-review-and-correction).

## Broken or pending

The scoped API reports approval-first off and zero open skill findings. The developer saw only Personal Review. A supported space-wide setter remains unconfirmed. Phase 02 acceptance and any later phase require separate decisions.
