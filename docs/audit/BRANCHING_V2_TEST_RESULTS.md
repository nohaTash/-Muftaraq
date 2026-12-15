# Branching V2 verification

The development branch starts at `origin/hanouf@66033dc9324d1f75520d95bdd42fe1c7f2c4834a`. Remote heads matched the audited branch tips when fetched. The original checkout and its local audit files were preserved. This report records V2 work separately from the historical audit.

The historical baseline was 82 passing unit tests and 60 of 66 browser cases, with four failures and two real-video skips. V2 covers F02, F03, F05, F08 and F12 under the scope of APP-03, APP-04 and APP-07. The Home and Details regressions exercise APP-02 and the handoff to the existing player. The original FR mapping remains open in the traceability table.

## Scope of evidence

| Regression group | Verification |
|---|---|
| Cases 1–3 and 9 | The existing editorial review browser suite exercises the two Wikimedia audio fork points and their four authored options. V2 separately exercises cross-MP3 return, audio/video sequences and divergent endpoints. The browser tracks the same session ID and verifies that divergent completion leaves the origin incomplete. |
| Cases 4–8 | The original synthetic browser suite covers explicit and opted-in automatic defer, completion and persistent dismissal. V2 adds a deferred video option with progress, reload, independent session and original checkpoint separation. Repository tests cover deduplication and stable tombstones. |
| Cases 10–16 | Unit tests cover the repeated-quarter regression, overlapping ranges, media/version isolation and evidence keyed to a visit and session. Browser checks read the trace and show consumed destination windows in Personal Summary. Failed or unplayed destinations do not supply intervals. |
| Cases 17–22 | Branching tests cover both race orders, silent seek across a fork, switching modes, paused branch restoration and suspended pending timers. Media wait, decision wait and playback uses are distinguished. |
| Cases 23–24 | A clean context checks memory-only playback and no automatic history after reload. Fake IndexedDB tests upgrade representative v2 and v5 data, preserving notes, deferrals, intervals and the legacy store while adding ordered events. |
| Cases 25–29 | Generated 320×180 H.264 footage, isolated through Playwright interception, verifies audio→video, video→audio, video→video, unavailable and short destinations, single active transport, and rapid switching. |
| Cases 30–32 | Branch quota preparation sets the remaining balance after the decision opens, isolating exhaustion inside the selected clip. Home queries and categories survive returning from Details. Production artifact checks cover both normal and review-mode builds, including excluded test video, local index and review graph markers. |

The MP3 test copies have SHA-256 `e5e5a58af422964b812b65751f2f141a8cb5ca055135fe6c7f2469cdd21e7813` and `b697c9be806414deda3b3473a46b727299a61cf8a0b944999ad927b0760bd1dd` for CC-WMEG-02 and CC-WMEG-01 respectively. The license, automatic transcripts and existing chapter metadata match the audited copies. The cross-content choices in the browser fixtures are technical ranges. No editorial claim is inferred from those test ranges.

## Executed checks

| Check | Result |
|---|---|
| `npm run typecheck` | Passed. |
| `npm test` | 87 passed across 12 files. This includes the IndexedDB migration, idempotent deferral import, version matching and 25% replay regression. |
| `npm run test:e2e` | 90 passed, 2 skipped, 0 failed and 0 flaky on the final checkout. Edge ran 29 cases at 360 px, 11 at 768 px and 50 at 1280 px. The two skips were the local real-video cases at 1280 px. |
| `npm run build` | Passed. |
| Vite builds in `real-audio-review` and `local-media-review` modes | Both passed. |
| Build isolation | Each output contains the same two approved MP3s. No synthetic video, private index, temporary unlisted MP3 or editorial review graph was emitted, including in a check with private sentinel files present. |

Vite still reports a main chunk above its 500 kB warning threshold. The final build reports 577.83 kB, or 186.95 kB with gzip.

The 14 editorial origin cases passed, including the four authored options on both mobile and desktop, Free mode, timeout behavior, isolated review and deferred re-entry. All 22 V2 cases passed across tablet and desktop. They include transport checks using both existing MP3s and the generated video. RTL, LTR, light, dark, keyboard controls, and 200% text reflow were exercised by the browser suite.

Playwright captured browser errors across all 22 V2 cases. Its only captured errors were the intentional HTTP 404 for the missing media fixture, once at each tested width. The final browser command exited successfully in 6m30s, and the test ports were closed afterwards.

An earlier full run had three failures. The Details case timed out on cold navigation after its filter assertions, the mobile Free-mode case could reach the next fork before its seek, and the tablet divergent case exceeded a short endpoint wait. Targeted runs exposed a remaining filter update race and a slow synthetic audio start. The final run includes the fixes and new assertions. The premature run interrupted after a Vite dependency re-optimization is retained in the local logs.

## Existing assertions adapted

- The real-video suite now uses the isolated local review origin and the unified decision panel. Its two cases require the source video and, for the axis-14 case, both destination files and a validated graph. It checks continuity, free-mode behavior, both decision labels, and deferred playback at the authored offset.
- The session-path tests now assert distinct visits and separate sessions, replacing the old expectation that duplicate transitions were collapsed across history. The knowledge suggestion test seeds a complete, consented session alongside its interval.
- Browser contexts that verify storage explicitly opt in. A separate clean context covers the default-off policy. The previous intra-content case still asserts that per-path branch evidence stays out of IndexedDB without the existing session permission.
- The quota branch test sets the balance while playback is paused at the fork. The earlier test could exhaust its allowance before the fork during a slow run. The speed test checks the media element's 2× rate and polls for the advancing position. The clipboard test uses the active app origin, and routing tests wait for the lazy page component while checking the same headings.
- Home commits the category and text query synchronously before opening a result. The details tabs carry the previous Home URL forward. The browser case checks the returned category in the URL and pressed state after visiting two details tabs. The playback regression pauses below the second fork, switches modes, and seeks to the end with the original session and deferred state intact.
- The browser runner disables hot replacement and starts Vite directly on Windows. Early runs exposed duplicate hot-reloaded stores during development and a circular startup read in the editorial catalog. The callback used for cross-content lookup is now lazy, so validating an intra-content draft does not require a fully initialized catalog.

## External acceptance

The three Hanouf MP4s and their local catalog, transcript and axis-14 metadata were unavailable. The real-video test cases cannot certify titles, playback, source approval or branch timing until the team supplies those files. The existing raw transcripts are automatic and the supplied audio review retains its human-approval checklist.

The test working paths are `test-results/verification/` for command and JSON logs and `test-results/branching-v2-delivery/` for Playwright evidence. Those directories and the historical audit logs are outside the delivery commit. The JSON report includes the captured browser errors for each V2 media case. The four scenario images are `intra-content-branch-and-return.png`, `cross-content-branch.png`, `divergent-video-ended.png` and `deferred-progress.png` under their desktop and mobile or tablet test subdirectories.
