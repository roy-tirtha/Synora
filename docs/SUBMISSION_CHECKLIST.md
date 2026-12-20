# Buildathon submission checklist

Checked against the [official rule book](https://www.buildathon.studio1hq.com/rulebook), [PS-05 brief](https://www.buildathon.studio1hq.com/problem-statements), and [event FAQ](https://www.buildathon.studio1hq.com/) on 20 December 2026. The organizer extended the deadline to **20 December 2026, 11:59 PM IST**. The portal requires the developer to submit; this repository records no submission receipt.

## Ready in the repository

- [x] Public project source and regular milestones on `main`.
- [x] Working local application with eight pages and server-side Geniffy core flow.
- [x] README explains setup, Geniffy usage, files, verified capabilities, and honest limits.
- [x] `.env.example` contains names only; real keys remain outside Git and browser assets.
- [x] Sanitized Phase 02 save → return → retrieve → continue proof and numerical comparison.
- [x] Reproducible test, browser, scoped credential, and secret scan instructions.
- [x] Three-minute demonstration script in [DEMO_SCRIPT.md](DEMO_SCRIPT.md).

## Developer actions before the portal closes

- [ ] Confirm the **registered two-person team** and each member's Geniffy account. Neither is proven by the repository.
- [ ] Record and upload the three-minute video with the four required steps. Check link access and runtime.
- [ ] Provide an unedited screenshot or short clip of the coding agent connected to Geniffy MCP during development, if the existing evidence does not satisfy the portal.
- [ ] Complete the short developer feedback form linked from the official rule book.
- [ ] Submit the public repository, README, working demo information, video link, and Geniffy proof through the official portal **by 11:59 PM IST on 20 Dec**; retain the submission receipt.

## Honest limitations to disclose

- Phase 03 handoff `f91d6c86…` remains pending. OpenCode's model request returned HTTP 429 before any native MCP tool call; no receipt exists.
- The space-wide Human Review approval-first setting is false, and the project has zero genuine open findings for the approved per-finding test. The correction proof is genuine, but approval-first proof is incomplete.
- The matched memory-on run was 6.73 seconds slower than memory-off on the small fixture; context transfer worked, speed savings were not shown.
- Task execution, parallel swarm, and fallback playback are labeled simulations. Automatic transcript capture and public multiuser deployment are not implemented.

## Deployment decision

The existing API is a **loopback-only local demo**. The `/api/ui/*` boundary checks local Host and Origin, and the agent handoff API uses local bearer identity. Hosting the static frontend alone would leave the core Geniffy flow unavailable. A public backend needs explicit authentication, per-user authorization and space binding, CSRF/origin protection, secure secret injection, durable activity storage and a deployment test before exposure. Keep the current loopback boundary for this submission.
