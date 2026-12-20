# MUFTARAQ autonomous cloud sprint

## Scope and starting state

- Repository `nohaTash/-Muftaraq`, workspace `C:\Users\PC\Downloads\muftaraq\muftaraq-unified-branching`, branch `feature/cloud-infrastructure`, baseline `9c879d6d5a314eb94dd7953c243ce6ac1c59340f`.
- Both attached copies contained the updated plan. The sprint reused the uncommitted Phase 03.2, 03.3, and 03.4.1 work already in the workspace. The prior accepted suite recorded 87 app unit tests, 62 Worker unit tests, five Worker browser tests, and six foundation browser tests passing. The previously approved serial run recorded 89 passes, one Free Listening failure, and two skips.
- Preflight found 53,543,251,968 bytes available on `C:` and 202,831,306,752 on `E:`. `dist` and `node_modules/wrangler` were junctions into `E:\muftaraq-phase032-3ea6f8c8` before the sprint.
- The final verification continuation ran for about 32 minutes on December 18, 2026. The test and build tables record individual wall-clock times.

## Phase 03.5 implementation

The team-review build projects two existing licensed audio sources onto `/media/<contentId>/<versionId>/<mediaId>`. One identity manifest links each tuple to its old URL, and the Worker alone maps it to a storage key. A mapped asset must match the prior URL and stored media identity and have approved rights and playback availability. Audio, alternate assets, and authored clip references share the lookup. The projection retains the rest of each catalog entry, including its version, timeline and rights metadata.

Each old MP3 URL resolves to the same representation as its canonical route. The team build omits those static MP3 copies and includes attribution and a private no-store asset policy. The deployable Worker needs an explicit media enable flag, the expected HTTPS host, a verified Access assertion, an R2 binding, and an allowlisted path. The checked-in team configuration has no public or preview endpoint, assets, variables or binding. Unit verification includes a valid signed token with the feature disabled and an unsigned request with the feature enabled. Both make zero R2 operations on canonical and legacy paths.

Local review uses the bundled app and a dedicated loopback origin on `127.0.0.1:8791`. It uses the same media handler and local R2 protocol, with separate fixture storage and a test-only catalog. The fixture set includes a deterministic synthetic WAV, the existing synthetic MP4, two authorized existing audio copies, and a missing-object case. The standalone player, evidence repository, and Branching Engine V2 are the existing application implementations.

### Sprint file inventory

| Area | Files |
|---|---|
| Catalog | `src/data/knowledge/mediaRoute.ts`, `projectTeamReviewCatalog.ts`, `team-review-identities.json`, `teamReviewCatalog.ts` |
| Worker | `worker/index.ts`, `worker/media.ts`, new `worker/team-media.ts`, new `worker/team-review-objects.json` |
| Build and types | `.gitignore`, `package.json`, `vite.config.ts`, `tsconfig.app.json`, `tsconfig.node.json`, `tsconfig.worker.json` |
| Local review | `wrangler.player-review.local.jsonc`, `playwright.player-review.config.ts`, `scripts/seed-worker-fixtures.mjs`, `tests/worker/player-review-catalog.ts`, `player-review-media.json`, `player-review-worker.ts`, `player-review.spec.ts` |
| Checks and documentation | `tests/unit/teamReviewCatalog.test.ts`, `tests/worker/access.test.ts`, `docs/CLOUD_MEDIA_DEV.md`, this report |

The sprint added no dependencies. The existing pending dependency pins are Wrangler `4.175.0` and `jose` `6.3.1`. The lockfile changes against baseline belong to earlier phases.

## Verification and environment findings

The standard Wrangler browser launch failed during esbuild entry discovery with a Windows sandbox directory-read error. The explicit `--no-bundle` launch also failed at entry discovery. The verification used the already installed Rolldown to produce ESM modules and Wrangler's installed Miniflare runtime to serve those modules on loopback. The temporary harness uses the checked-in Worker entry points, asset routing, compatibility date, and local R2 state, with the original Edge assertions and test limits. The default project commands remain available for an ordinary development shell. No permission escalation was used. Harness scripts are under the ignored `.wrangler/sprint-verify` directory.

| Check | Result |
|---|---|
| App type check | Passed in 4.020 s, including the new fixture catalog and browser tests. |
| App unit suite | 90 passed in 17.207 s, including the three new catalog tests. |
| Worker types and type check | Passed, including generated bindings, in 22.732 s. |
| Worker unit suites | 63 passed in 5.832 s. This includes 28 Access and routing checks and 35 media checks. |
| Worker HTTP and native browser suite | Five passed in 30.243 s, including exact HTTP ranges, the closed team entry point, audio/video seeking, and cancellation on a source change. |
| Bundled player with local R2 | Eight passed in 65.607 s, with one worker and zero retries. |
| Existing foundation suite against the local Worker | Six passed in 32.033 s across mobile and desktop, including app navigation, preference persistence, and Studio routes. |
| Team-review build | Passed in 16.654 s, with three catalog consistency tests. |
| Local player build | Passed in 4.873 s and used the separate local R2 fixtures. |
| Ordinary production build and hash comparison | 74 of 74 files matched the approved `dist` output byte for byte. Build took 11.032 s. |
| Existing `real-audio-review` and `local-media-review` builds | 74 of 74 files matched the approved `dist` output in each mode. Builds took 5.971 s and 10.023 s, respectively. |

The bundled player cases confirmed these behaviors over real loopback HTTP with unmodified media responses.

- Canonical and legacy audio returned matching ETags, ranges, cache headers, and bytes.
- Free Listening sought in both directions over native MP3 and MP4 streams. The synthetic origin passed an authored fork in Free Listening without prompting.
- Interactive playback switched from audio to video to licensed audio, returned to the original recording at the authored 6,200 ms anchor, and retained one session. IndexedDB recorded the exact branch ranges of 2,200–5,600 ms and 5,000–7,000 ms. The summary still showed the video evidence after direct navigation.
- A divergent path completed without completing the origin. Deferred exploration restored its partial position after reload, completed independently, and preserved the original checkpoint and evidence.
- The Worker returned a plain `404` for a missing R2 object. Recovery restored the original source paused at the authored 4,300 ms position and left branch evidence empty.
- With history consent off, the session showed evidence in memory and left no persisted interval, progress, or session rows. Reload cleared the memory-only evidence.

Vite emitted its existing large-chunk advisory. An app unit run that overlapped other verification work recorded 87 passes and three routing failures for `/`, `/app/home`, and `/app/explore` while lazy screens were loading. The isolated run passed all 90 cases. Initial local browser runs also exposed a missing fixture import, an ambiguous status locator, and phase assertions that began before native playback or a clip transition. The fixture catalog is now type-checked and the new browser tests observe those transitions before asserting their results. Existing app tests and their time limits are unchanged.

### Build isolation and working tree audit

The team output has 73 files with attribution, the knowledge index, and the `_headers` cache policy. The isolated player output has 72 files. The build scans found synthetic identities and fixture routes exclusively in the local output. They found no private R2 object keys, local bucket name, or embedded key material in the ordinary, existing review, or team output. The two projected outputs each omit direct MP3, MP4, and WAV files. The standard builds continue to include the same two licensed static MP3s as the approved package.

The Git audit found six modified tracked files and 29 untracked source, test and documentation files, including earlier pending phases. It found no staged changes, generated test artifacts, credentials, media binaries, or private catalog files among those 35 paths. `git diff --check` passed. The changes leave the starting branch and commit intact. The existing `E:` backing directories remain in use. Final disk readings were 58,444,795,904 bytes on `C:` and 202,874,658,816 on `E:`. The final live Access, private R2 delivery, and real-video checks require owner action.

### Full serial app suite

`npm.cmd run test:e2e -- --workers=1 --retries=0 --output=test-results/sprint-serial --trace=retain-on-failure` finished in 19 min 53.387 s with 86 passed, four failed, and two skipped. The two existing video skips require the absent local review MP4. All six foundation cases and the known Free Listening case passed in this run. All four failures occurred on existing Vite routes or during setup of an existing test fixture.

| Existing case | Observed failure |
|---|---|
| Mobile Content Details, [editable AI draft](../../tests/e2e/content-details.spec.ts#L120) | The question-draft textbox was unavailable at the assertion. The case hit its 30 s limit. |
| Mobile Content Details, [single-player continuity](../../tests/e2e/content-details.spec.ts#L128) | Browser context setup hit its 30 s limit while installing storage state. Edge reported `net::ERR_ABORTED`. |
| Tablet Branching V2, [missing destination](../../tests/e2e/branching-v2.spec.ts#L245) | The session and 4,100 ms checkpoint matched. The sampled transport was `seeking` where the test expected `paused`. The desktop instance passed. |
| Desktop branching, [restored decision timer](../../tests/e2e/branching.spec.ts#L33) | The existing fixture's fetch of the Vite catalog module failed with `ECONNRESET` during reload. The mobile instance passed. |

An independent focused run used one worker and zero retries and finished in 1 min 8.516 s. The two mobile cases and the desktop timer case passed. Tablet recovery failed again with the same `seeking` state. The unchanged player sets that state when the native `seeking` event arrives, then sets `paused` on `seeked` if its media element remains paused. The assertion samples transport immediately after the recovery click.

For a reference check, Vite used a temporary copy of `vite.config.ts` from baseline `9c879d6d` and the unchanged tracked application and test sources. Both tablet repetitions failed at the same assertion, in 10.3 s and 10.0 s. Each retained the correct session and 4,100 ms checkpoint and observed `seeking`. This reproduces the result with the baseline Vite configuration. Both traces were retained. The reference runner was stopped during Windows server teardown after both cases finished. Preserve the tablet failure in the final audit alongside the separate Free Listening issue. The full-run failures remain part of the sprint record.

## Free Listening evidence investigation

The existing [desktop Free Listening assertion](../../tests/e2e/player.spec.ts#L56) derives an interior window from a slider reading with one-second steps, taken before Playwright clicks Forward 15 seconds. It reads raw IndexedDB intervals after playback is paused. The original serial failure artifact did not include the raw interval rows. Five earlier isolated repetitions with one worker and zero retries produced three passes, one recurrence at line 56, and one initial-position failure on line 34.

Five fresh traced repetitions ran with one worker and zero retries in 1 min 31.062 s. One passed. Four stopped at line 34 before seeking, with slider positions of 1,000, 0, 1,000, and 1,000 ms against the strict `> 1,000 ms` expectation. Each received an initial `206` from Vite, and the reported waits for those response headers were 12–23 ms. Those traces do not establish when decoding and uninterrupted playback began. The passing repetition sampled 5,000 ms and checked 6,000–19,000 ms. Its raw intervals were `0–4,584`, `4,584–5,143`, and `20,241–21,959`, leaving a gap of 15,098 ms. The four startup failures produced no seek interval evidence. The prior line 56 recurrence remains the evidence for the skipped-window analysis.

| Observation in the recorded recurrence | Milliseconds |
|---|---:|
| Slider read before click | `4,000` |
| Window the test asserted had no overlap | `5,000–18,000` |
| Raw persisted intervals | `0–4,699`, `4,699–5,129`, `20,129–21,766` |
| Actual interval gap | `5,129–20,129` |
| Pre-seek overlap with the test window | `129` |

The trace recorded 104 ms from the slider response to the start of the click action and 908 ms to completion of that action. The Free Listening timeline exposes a slider with 1,000 ms steps. `audioEngine.skip()` uses the native media position when the button handler runs. The engine closes the interval synchronously at the old position, writes the new native `currentTime`, suppresses accounting during seeking, and reopens when `seeked` fires. The store queues already computed interval bounds for persistence. The repository adds those bounds to IndexedDB, and coverage uses interval union separately from the raw rows asserted by Playwright.

The 15,000 ms gap confirms a sampled-boundary mismatch in this captured recurrence. IndexedDB latency or coverage merging could affect when data appears in the test, but neither explains the 129 ms overlap in these raw rows. The trace cannot establish the cause of the earlier startup failure, nor rule out other browser ordering defects in different scenarios. The owner's manual duration check showed no incorrect listening duration.

[`listening.test.ts`](../../tests/unit/listening.test.ts) covers coverage union and repository persistence. [`branchingV2.test.ts`](../../tests/unit/branchingV2.test.ts) covers repeat clips and version isolation. Neither observes the exact browser media position at the Free Listening seek boundary. The local R2 tests verify native seeking and exercise cross-media evidence with exact clip bounds.

Free Listening and interactive origin playback share the seek and accounting code. Branch and deferred clips also use it, with authored clip start and end clamps and separate exploration sessions. The captured recurrence does not demonstrate false coverage in any of those paths. Keep the issue open for the final audit. With separate approval, the smallest supported correction is to observe the exact native position immediately before and after the seek setter, account for intentional file-end clamping, and wait for the relevant persisted session rows. Assert that no raw interval overlaps that exact skipped span and that the gap matches the seek. Add deterministic coverage for already-playing, paused, repeated, and event-ordered seeks and retain the interactive, return, and deferred isolation checks. This sprint leaves the existing test and evidence code unchanged.

## Owner handover

**Phase 03.5 local acceptance.** Implementation, isolated builds, local media delivery, and app integration passed their focused checks. The full serial Vite suite is still failing and both baseline playback checks remain open. Deployed Access assertion forwarding, protection of alternate hostnames, live R2 range delivery, and transfer of an approved video larger than 1 GiB remain unverified. The sprint used loopback runtimes and emulated R2 throughout. All repository changes remain uncommitted.

1. Follow the [Phase 03.4.2 dashboard checklist](../CLOUD_MEDIA_DEV.md#phase-0342-manual-dashboard-checklist). Protect all traffic on one preview hostname with an exact email allowlist and keep alternate hostnames and previews closed.
2. For Phase 03.4.3 use `dist-team-review`, the Worker-first route list, and the initially disabled team entry point. Verify Edge Access for HTML, assets, deep links, and direct media routes before enabling storage-backed delivery.
3. For Phase 03.6 confirm bucket privacy, match approved assets to exact object keys, and verify live native seeking, `206`, `416`, session expiry and alternative URL denial. Verify any separately approved real MP4 larger than 1 GiB on private R2. The local fixture size and simulated offset tests cover different aspects of delivery.
4. Review final acceptance and the pending Git working tree before authorizing a commit or push.

```powershell
npm.cmd run build:team-review
npm.cmd run build:local-player-review
npm.cmd run worker:player-review:fixtures
npm.cmd run worker:player-review:dev
npm.cmd run worker:test:player
```

The [development runbook](../CLOUD_MEDIA_DEV.md) covers the local port, environment settings, and immediate rollback by disabling the team media flag and closing the affected route.
