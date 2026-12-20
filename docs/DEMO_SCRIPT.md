# Three-minute Synora demonstration script

Record the actual Geniffy interaction and cross-agent evidence. The Workbench's **Simulation** labels are for explanation, not proof of a new agent run. Keep credentials, private account details, and browser developer tools' authorization headers out of the recording.

| Time | Screen and narration | Evidence to show |
| --- | --- | --- |
| 0:00–0:20 | **Problem.** “A second coding agent often repeats a failed fix because it cannot see the first agent's work. Synora uses one scoped Geniffy project space to carry that context.” | Synora Workspace and `synora / Synora` status. |
| 0:20–0:50 | **Save.** Show the Phase 02 Codex synthetic retry-delay source with its safe integer guard, two failed approaches, and done/next/broken handoff. Explain it was saved through native Geniffy MCP. | [Phase 02 provider source and event order](evidence/phase-02-handoff.json); show the actual Geniffy source, not a recreated animation. |
| 0:50–1:10 | **Return.** Switch to the fresh OpenCode Phase 02 session. State that it is a different agent with a fresh session and the same limited project space. | Recorded OpenCode session proof in [integration notes](GENIFFY_INTEGRATION.md). |
| 1:10–1:45 | **Retrieve.** Show OpenCode's native briefing, search, exact source fetch, and the two rejected 3/5 approaches before its edit. In the Workbench, run a live task-cued briefing and open the source provenance. | Native source IDs and live `/api/ui/briefing` response, with the screen labeled **Live Verified** or **Recorded** as appropriate. |
| 1:45–2:15 | **Continue.** Show the single safe integer guard edit and 5/5 fixture test. Do not imply the newer Phase 03 pending handoff has been acknowledged. | Phase 02 passing test and Geniffy acknowledgement source; Handoff Centre shows current `pending` Phase 03 state. |
| 2:15–2:40 | **Control and correction.** Show memory `41895` struck with replacement `42760`/`42761`, then the live Review readout. State clearly that `review_first` is false and no new finding was approved. | Live correction history, read-only Review status. |
| 2:40–3:00 | **Measurement and close.** “Both runs passed 5/5. Memory on recovered the context but took 20.12 seconds, versus 13.39 seconds off. This small fixture demonstrates continuity, not a speed gain.” Show the repo and README. | [Matched comparison](TESTING.md#phase-02-handoff-and-comparison), source links, public GitHub repo. |

Before upload, verify the recording is approximately three minutes, the four required steps appear in order, all shown live data is genuinely live, and the video link can be opened without the developer's local environment. The [official rule book](https://www.buildathon.studio1hq.com/rulebook) requires a three-minute save → return → retrieve → continue video.
