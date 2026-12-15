# APP-03 Interactive Player and SM-02 Branching

[Branching Engine V2](BRANCHING_V2.md) is the current architecture. The implementation and results below describe the original Noha phase and are retained for comparison.

The local player implements UF-03 through UF-06 on the existing `/app/player` route. `audioEngine.ts` owns one HTML Audio element for the full player, the Mini Player and independent exploration. Zustand exposes playback and branching state to React. The pure `branchingEngine.ts` validates authored data and calculates transitions. Repositories own IndexedDB access.

## Authored content

A `BranchGraph` belongs to an immutable content version. It defines forks on the original timeline. Each fork references an original segment and carries a stable ID, bilingual prompt, two or three options, and a default action. Each option has a bilingual title and purpose and a linear sequence of licensed, time-bounded clips. The endpoint is either a timestamp on the original episode or the end of a divergent path.

Validation checks content and version keys, original and clip bounds, unique IDs and fork positions, default references, complete source attribution and restrictions. A return must be at or after its fork and before the end of the original. Clips have authored endpoints and no nested decisions. This topology prevents backward cycles. An invalid or restricted graph leaves the original Free experience available when that original is playable. Media can still fail to load in the browser after metadata validation, in which case the player shows a playback error. Catalog rights metadata is a local availability check. Production permission enforcement still requires a trusted publication and delivery service.

## Transitions

| Event | Result |
|---|---|
| Continuous original playback in Free crosses a fork | Audio continues. Automatic deferral requires a separate, active opt-in. |
| Continuous, eligible original playback in Interactive crosses a fork | Audio pauses at the authored timestamp. The engine creates one encounter for the session/fork and opens the decision panel. Bounded chapter-only playback keeps its chapter boundary. |
| Seek or skip | Closes the previous evidence interval. Playback starts a new interval at the landing position. Forks crossed only by the seek stay silent. A later forward playback crossing can encounter an unresolved fork. A resolved fork stays resolved until a new session. |
| Choose, continue, explicitly defer or time out | The first valid action for the pending encounter wins. Continue and defer return to original playback. A choice activates its first clip. |
| Clip reaches endpoint | Advance to the next authored clip. The last clip returns to the original at the authored anchor or ends the path. |
| Interactive → Free with a pending decision | Record a mode-switch resolution, clear the timer and keep audio paused. |
| Interactive → Free during a returnable path | Keep the current clip and its play/pause state. On clip completion, continue original playback at the authored return. The listener can also use the return action immediately. |
| Interactive → Free during a divergent path | Keep the current clip and its play/pause state. The authored sequence determines the endpoint. |
| Free → Interactive | Keep the session and current position. Apply Interactive behavior to subsequent eligible playback crossings. |
| Quota runs out | Pause the existing session in place, save progress and show the balance state. |

An encounter ID encodes the session and authored fork IDs. The engine compares the ID and replaces the pending state synchronously before starting async writes or loading media. Timer/manual interleavings therefore resolve once. A monotonic clock drives the timer while a valid encounter is open. The default is 15 seconds and the available settings are 5, 10, 15, 30 and 60 seconds or Off. A setting change applies to future encounters. A timeout selects the authored default and carries its own resolution reason. Opted-in automatic deferral excludes a branch that timeout selects. Restored pending timers are suspended and exclude time spent closed. The listener may resume the timer or choose immediately. Studio navigation suspends a pending timer and pauses audio.

## Storage and evidence

IndexedDB v2 adds `branchCheckpoints` and `deferred` and preserves v1 sessions, intervals, progress and balance. The ordinary progress record still tracks the original episode. Explicit per-session permission enables an additional checkpoint containing the mode, decisions, current clip, times, rate and pending encounter. Loading verifies the version, rights, identifiers and bounds, and restores paused. Turning off the remember option removes the branch checkpoint and disables subsequent branch interval persistence. Revocation of previously recorded intervals and full retention policy are part of AUD-10. With the option off, branch intervals for the loaded session can still be read in memory for the evidence handoff. Automatic deferral permission stays in memory and resets when a session is restored.

Deferred items are keyed by content, version and fork. The transaction adds eligible options idempotently. The first creation keeps its originating session and explicit or automatic provenance. Dismissal leaves a tombstone, so later crossings cannot recreate the item. Exploring an option creates a separate listening session and preserves the original episode checkpoint. Each option stores its own cursor and heard intervals. Completion requires reaching the final endpoint and coverage of the authored ranges. Partial progress can reopen through the deferred option. A version mismatch or unavailable clip prevents that option from opening.

The summary handoff reads session intervals and separates branch media ranges from original ranges. Seeking, buffering, decision waiting and reading consume no listening allowance. Transport ending and listening coverage have separate meanings. Deferred coverage is a prototype completion rule. Production summary thresholds remain open under AUD-05. Quota is local per device and calendar day. Account-wide enforcement and concurrent playback across multiple tabs remain production work.

## Verification

Run `npm test`, `npm run test:e2e -- --workers=1` and `npm run build` from the repository root. Use `npm.cmd` in PowerShell when it blocks npm’s script shim. Browser tests use installed Microsoft Edge and the Vite dev server at `http://localhost:5173`. `tests/fixtures/branching.ts` defines an isolated version and `tests/e2e/branching.spec.ts` intercepts the catalog request within its test page. Test audio is generated as WAV signals in memory. The normal catalog and production bundle have zero synthetic branching fixtures.

| Candidate test | Evidence in this iteration |
|---|---|
| AT-02 Free mode no interruption | E2E Free playback crosses a fork without prompting. A seek creates neither playback coverage nor deferred records for skipped time. A separate E2E case checks opt-in automatic deferral. |
| AT-03 Branch playback | Unit cursor and endpoint checks. E2E exercises pause, keyboard choice, two branch clips, authored return, divergence, one audio element and Mini Player continuity. |
| AT-04 Authored timeout default | Unit covers continue and a selected branch as defaults. E2E verifies that a restored suspended timer resumes and resolves using the fixture’s continue default. |
| AT-05 First valid resolution wins | Unit tests both manual-first and timeout-first ordering against the same encounter. |
| AT-06 Mode safe return | E2E covers mode changes in a waiting decision and inside a returnable branch. Unit covers an early return after the current clip and the divergent endpoint. |
| AT-07 Deferred dedup and progress | Unit covers concurrent creation, partial independent progress, full coverage and dismissal. E2E opens a deferred option from Home, completes it and checks that dismissal persists. |
| AT-17 Timeout attribution | Unit and E2E distinguish timeout from manual choice. |

On 2026-12-14, 62 unit tests and 48 browser tests passed, including 20 APP-03 cases at 360px and 1280px. TypeScript and the production build passed. The main JavaScript chunk is 534.24 kB (173.87 kB gzip), above Vite’s 500 kB warning threshold. Browser checks covered Arabic and English, light and dark themes, keyboard selection, reduced motion and 200% text sizing. The real player was also checked for horizontal overflow at ten widths from 360px to 1440px.

Formal acceptance on authorized branching media, a full accessibility audit, cross-browser verification and production consent validation are pending. For screenshots of the synthetic flows, set `MUFTARAQ_CAPTURE=1` before running the browser tests. They write to the ignored `preview.local/app-03/` directory with a `synthetic-` prefix.

## Activation requirements

The published catalog offers episode `CC-WMEG-02-v1` in Free Listening. The [real audio review](REAL_AUDIO_REVIEW.md) records the transcription, proposed chapters, knowledge candidates and authored ranges in a separate version. The `real-audio-review` Vite dev mode on `127.0.0.1:5174` alone substitutes the review catalog. This keeps review checkpoints, deferred items and usage in an isolated origin and excludes the review data from every production build. The existing validator checks the projected graph. Publication requires a separate editorial approval tied to the version and confirming timing, rights, prompts, evidence and endpoints. AUD-08 remains open. The personal knowledge library, researched summaries, voice and AI responses are separate future integrations. The existing editable AI handoff carries content and a listening anchor with the local navigation, and it does not submit a request.
