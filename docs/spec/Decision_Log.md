# Decision log — V1.0 Provisional

## Branching V2 implementation decisions · 2026-12-16

- The team approved same-content return, cross-content return, divergent paths and independent deferred exploration. The existing BranchGraph owns all four. Each branch clip resolves to an explicit versioned asset. Older same-recording clips can inherit a source identity from their owning version.
- A grouped legacy DeepDive becomes a divergent decision when its authored origin and target metadata can be validated. Its destination end is the cataloged media duration. Production publication of new material still requires rights and editorial approval under AUD-08.
- The session history preference defaults to off. The existing session-level remember option remains explicit. Deferred progress and saved notes are explicit local records. Schema v6 preserves legacy rows and adds ordered learning events. Retention, deletion, account consent and concurrent-tab authority remain open under AUD-10.
- The summary separates visited media, wall time, unique ranges and endpoint completion. Unapproved transcripts supply no new source-backed claims in the session summary. AUD-05 remains open for other editorial thresholds and mastery is outside listening evidence.
- AUD-12 retains forward-play encounters, first-valid resolution, suspended restored timers, and manual pause. A validated graph cannot nest decisions in branch clips. Unavailable destinations require explicit recovery.

Approved baseline: batches 1–6; option B export from available specifications. Design values and demo parameters approved as prototype defaults, not production evidence.

Open / TBD:
- AUD-01 Original 313 FR register and exact mapping unavailable; feature-level traceability only.
- AUD-02 Full CMP IDs and per-control bilingual copy unavailable; reconcile before claiming complete screen coverage.
- AUD-03 Canonical data names listed; notification/export/recommendation entities, physical schema and retention TBD.
- AUD-04 Supporting routes not all finalized; primary routes canonical.
- AUD-05 Completion thresholds and partial summary evidence policy TBD.
- AUD-06 Daily reset timezone, fair use, AI units and commercial settlement TBD.
- AUD-07 Mixed-session analytics classification and cohort threshold TBD.
- AUD-08 Authorized audio/transcripts, segment timing, 36-segment split, remaining fork graphs not created.
- AUD-09 Contrast/accessibility/performance untested; original logo asset absent.
- AUD-10 Production security, consent withdrawal, deletion/retention and offline policy TBD.
- AUD-11 Six personas versus eight institutional members: additional synthetic member records needed.
- AUD-12 Voice capture maximum, timer race, seek encounter semantics, restore pending timer need tests and final policy.
- AUD-13 Earlier detailed screen specifications not all available verbatim; reconstructed baseline is not full historical transcript. Exact supporting screen layouts, fields and acceptance cases require confirmation.

Export decisions: English implementation prose with Arabic terminology; compact consolidated screen format; CSV traceability at feature level. These are editorial choices, not newly approved product requirements. Do not silently fill TBD items.

## Provisional APP-01 implementation choices (2026-12-13)

- The hero uses the first playable catalog record and falls back to the first catalog record with availability information. Editor’s picks are an explicit selection across learning, technology and media. The category filter uses the program’s existing category assignments.
- Home search uses `q` and `category` in the existing `/app/home` URL. Suggested AI questions use `draft` on `/app/ai`, with edits kept in the open page. Supporting routes remain subject to AUD-04.
- The low-balance state begins below 15% of the existing 30-minute Free allowance. The UI displays the remaining clock. Device-local dates remain provisional under AUD-06.
- Episode covers stay attached to catalog IDs. Programs and categories share the related visual family. The open-knowledge hero and journeys artwork are editorial illustrations. They do not depict speakers or serve as content evidence.
- Recently Added accepts verified `platformPublishedAt` metadata. No dates were added to existing records. Trending and consent-based personalization still depend on eligible aggregate metrics and approved consent policies.

## Provisional APP-02 implementation choices (2026-12-13)

- The details page keeps its tab in `?tab=knowledge` or `?tab=related`. Overview uses the primary URL. The contextual Home link restores the last Home URL within the App shell. Direct entry uses plain Home. This introduces no supporting subroutes under AUD-04.
- Catalog relationships prioritize the same program, then a documented knowledge or archive link when available, then shared program categories. The current catalog supplies the first and third relationships. No popularity or AI ranking is inferred.
- The clipboard action copies only the canonical Details URL for the existing public licensed record. It includes no personal state and conveys no new permission. Production rights and authenticated sharing remain under AUD-10.
- Resume checks the session’s content and version. Segment-only playback stops at the authored endpoint and interval coverage is clipped to the segment. Continue-from is an explicit unbounded seek within the original episode. The five neutral segment titles are preserved pending AUD-08.
- The available audio’s verified language is Arabic. Original and platform publication dates are independently optional. Year-only and month-only archival dates retain that precision. AI draft context carries the content ID and the exact version without sending the question.

## Provisional APP-03 and SM-02 implementation choices (2026-12-14)

| Audit | Local decision | Outstanding |
|---|---|---|
| AUD-04 | Path, decision and deferred sections use the existing `/app/player` page. The header links to the corresponding Details page. | Supporting product routes remain under review. |
| AUD-05 | Original transport ending, bounded segment ending, path ending and unique coverage are separate. Deferred completion requires coverage of every authored clip range and reaching the endpoint. | Product summary rules and mastery thresholds remain open. |
| AUD-06 | The existing simulated Free plan counts elapsed playing time and uses the device-local date. Main, branch and independent deferred playback share that allowance. | Account quota, authoritative reset time and commercial treatment remain open. |
| AUD-08 | Immutable graphs attach to licensed content versions. Original forks may select linear clip sequences ending at an authored safe return or a divergent endpoint. The one real recording remains Free. Synthetic fixtures exist inside tests. | The real recording needs verified context, authored relationships and authorized clips with source, rights and anchored timing. |
| AUD-10 | Optional branch checkpoints and branch interval persistence require a per-session local remember choice. Automatic deferral requires a separate session opt-in and resets on restore. Explicit defer and its subsequent progress are stored locally. | Production authorization, retention, consent withdrawal, synchronization and multi-tab authority remain open. |
| AUD-12 | The first valid decision handled for each session/fork wins. A seek skips prompts, and a subsequent actual playback crossing can trigger an unresolved fork. Switching to Free cancels a waiting choice and keeps playback paused. A restored countdown is paused until explicitly resumed. | Final encounter, timer, restoration and voice policies require product review. |

## Real episode review decisions (2026-12-14)

- AUD-08 remains open. The recording on Commons credits ولاء and offers CC BY-SA 4.0. The local review reuses time ranges from the same MP3 and preserves that attribution. The version for review is isolated from the published version and its checkpoints. [Source and review evidence](../REAL_AUDIO_REVIEW.md)
- The draft uses the original listening sequence as the default. Returning to the encountered position preserves all original material. Any option from later in the same recording is presented as a preview and can be heard again in the ordinary order. The technical validator checks the graph, while editorial approval is version-specific and requires human listening.
- Automatic transcripts and knowledge candidates are review inputs. They carry source/version/timing references and their own review states. Publishing direct quotations requires listening confirmation with speaker verification where a name is used.
