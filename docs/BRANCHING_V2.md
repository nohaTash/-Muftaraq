# Branching Engine V2

Development starts at `hanouf@66033dc9324d1f75520d95bdd42fe1c7f2c4834a`, which includes Noha's original work. The master specification, Decision Log and local system audit govern the implementation. The [traceability table](spec/Requirements_Traceability.csv) uses the available feature and screen identifiers. Its original FR mapping is still unavailable. The three reported videos and their axis-14 configuration are also unavailable in this checkout.

## Architecture before implementation

| Concern | Noha | Hanouf |
|---|---|---|
| Playback | Global audio controller with one branch session, two clocks and bounded clips | Same controller extends transport to video, while a page component chooses a destination and requests a separate start |
| Authored data | Versioned BranchGraph with a timed decision, ordered clips and explicit return or divergent ending | DeepDive metadata describes an origin range and destination timestamp |
| Decision | Deterministic encounter and settlement with timer, free mode and return | Visible links based on the current video position, including after seeking |
| Data | Branch checkpoints and per-option deferred progress, with optional path persistence | Separate laterDives and transitions stores. Transition is recorded before playback and omitted after deduplication |
| Evidence | Actual intervals tracked through the engine, with branch asset information | Home aggregates across visits. Personal Summary reads original ranges only |

## Implementation contract

The existing BranchGraph and its encounter settlement own all four paths. Legacy DeepDive records feed the same graph where their destinations and bounds can be validated. The existing player owns the active transport and switches media with source-aware coordinates. Deferred option progress uses the same repository and the original resume point remains independent. Evidence uses actual session order, source identity and the union of played ranges. Published audio and isolated editorial review stay distinct.

## State and media

The player keeps the origin content ID, version, session ID and origin position. A branch cursor identifies the selected option, clip, and position on the active asset. The cursor moves through an ordered sequence and then returns to the authored origin anchor or finishes independently. A branch cannot encounter a nested decision. An independent deferred exploration ends at the option's final clip, including when the original option would have returned.

Each clip is validated against an asset attached to the exact source content version. An older clip with implicit identity resolves only against the owning version's assets. Additional versioned assets can be declared in `mediaAssets`. A playable reference needs an available asset, a license, attribution, valid bounds and a playable URL. The resolver accepts project-root paths and credential-free HTTPS URLs. Future hosting can replace the URL without changing a graph's identity or timing contract. Playlist destinations are resolved again before playback. A source failure preserves the decision and offers a paused recovery to the authored origin anchor or, for an unavailable divergent option, to the suspended original position. Independent exploration can end after an error.

For two or three legacy deep links sharing the same authored origin point, the importer creates divergent options from each existing destination start through the cataloged end of that asset. This preserves the previous continue-to-end behavior and derives the endpoint from recorded duration. It does not add editorial timestamps. Links that lack the original group or validated destinations remain available as authored metadata for review. An explicit BranchGraph takes precedence at overlapping anchors. Restricted or incomplete imported graphs cannot enable interactive playback. The ordinary catalog remains playable in Free Listening wherever the origin is available.

The singleton swaps the active element when the media kind changes and unloads the previous element before starting another. An async play request checks its generation after seeking and allowance lookup and before acting on errors. On loaded metadata, a branch that exceeds the decoded asset is stopped. The timeline clips native and application seeks to the current authorized range. Transport clock and allowance are separate from the decision timer, which resolves once using the encounter ID. The default settings are 15 seconds or the user's 5, 10, 15, 30, 60 and off setting. Authored forks can override the timer. Restored pending timers are suspended. Free mode follows the original timeline. Automatic deferral requires the session opt-in and an eligible authored fork and option. Mode changes keep manual pause. Inside a returnable branch, Free mode returns after the current clip. A divergent or independent exploration keeps its authored endpoint.

## Deferred exploration and migration

The deferred key is origin content, origin version and fork. Both interactive and preserved legacy routes use the same per-option state, ranges, clip cursor and tombstone. Opening a deferred option starts a separate session and leaves the origin checkpoint intact. Partial progress resumes at the saved clip position. Reaching the endpoint and covering every authored clip is required for completion. Progress and explicit saves remain on the device as deliberate user actions.

IndexedDB v6 adds `learningEvents` with a compound session/order key and a session index. Additions to existing interval objects are backward compatible. Existing sessions, progress, deferred records, saves, notes and legacy stores remain in place. A v5 LaterDive can be imported repeatedly into the unified store when the original ID, anchor and option still match the validated catalog. Tombstones block re-creation. Unmatched items appear as unavailable with dismissal preserved. Legacy transition rows are retained. They lack reliable session or version references and are excluded from the current-session trace. Older branch intervals lacking verified source coordinates are excluded from source-backed coverage. No database reset is required.

Automatic history is off by default. Profile opt-in permits local session history and original playback evidence. The existing session-specific player checkbox additionally permits that session's branch evidence and checkpoint. With both disabled, playback and learning evidence continue in memory until the page closes. Explicit notes and deferred records remain separate. Changing permission does not retroactively add earlier intervals or erase existing explicit saves. The listener's daily allowance remains a local aggregate. This release does not define production retention, deletion, account synchronization or multi-tab ownership.

## Learning evidence

An authored encounter, decision reason, confirmed media start, return, path ending and load failure each have an ordered session event. Intervals contain the actual source content ID, version ID, media ID and media times. A visit is tied to the event that started the media transport. Home and My Knowledge show independently labeled current sessions, earlier sessions and deferred explorations. Repeated visits remain distinct. Playback after a return or in a later visit never increases the amount shown before an earlier transition.

For each source timeline, unique duration is the sum of disjoint interval lengths after sorting and merging overlap or adjacency. Segment coverage applies the same union after intersecting the intervals with the authored segment. Wall time sums the elapsed playing durations. Total media time sums all interval lengths, including replays. Origin coverage, branch coverage and path completion are reported independently. The same 25% played twice counts once. Pause, buffering, seeks, waiting at a fork and unplayed options do not supply coverage.

The personal summary lists the recordings and versions consumed, the session event sequence, the original and branch coverage, and deferred items apart from playback evidence. Only fully covered passages on a compatible timeline with an approved transcript status can serve as source-backed knowledge in the summary. Neither of the existing automatic Wikimedia transcripts is marked human-verified. Their playback evidence remains available, and existing explicitly saved notes or ASR excerpts remain visible as saves.

## Review environments and commands

```powershell
npm.cmd ci
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:e2e -- --workers=2
npm.cmd run build
npm.cmd run build -- --mode real-audio-review
npm.cmd run build -- --mode local-media-review
```

Regular development listens at `http://127.0.0.1:5173`. Use `npm.cmd run dev -- --mode real-audio-review` for the isolated editorial audio preview on 5174. To access existing IndexedDB history, keep the same hostname, protocol and port used to create it. The tests use the real Wikimedia streams for transport evidence and request-scoped technical graph fixtures for cross-content cases. The generated video fixture lives under `tests/fixtures` and is served only by Playwright interception.

Use `npm.cmd run dev -- --mode local-media-review` on 5175 when the team supplies the three expected MP4s, their `catalog.local.json`, chapter and segment metadata, index and source attribution. Keep the metadata's original anchor and destination entries. Verify their rights and versions, then stop the manual preview and run `npm.cmd run test:e2e -- video.spec.ts --project=desktop-1280`. Their expected paths and the license evidence are listed in [Real Audio Review](REAL_AUDIO_REVIEW.md). Normal builds copy only the approved public asset list and do not load local-review metadata or editorial graphs, including when invoked with a review mode name.

[Verification results](audit/BRANCHING_V2_TEST_RESULTS.md)
