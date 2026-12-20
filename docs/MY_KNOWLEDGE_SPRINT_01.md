# My Knowledge Sprint 01

This record covers MK-01 through MK-05 on the listener app. The four primary tabs are My Knowledge Map, My Library, My Knowledge Journey, and Deferred Exploration. Each tab has an address under `/app/knowledge?tab=…`. The App shell and player stay mounted during tab navigation. Explore retains its Browse Map, episode and chapter controls, assistant entry, and Next Idea. The circular map and relation evidence use the original graph geometry in the My Knowledge Map tab.

## Source and storage

A knowledge source carries the content ID, version ID, media ID when known, playback milliseconds, and optional passage identity and bounds. The shared source action checks the catalog edition, primary media identity, rights, availability, and timestamp bounds. The existing audio engine queues starts and refuses a knowledge action while a branch decision is pending. Transcript jumps validate the active asset and branch clip before seeking to the exact cue.

Saved records accept optional `mediaId` and `captureMs` fields in the existing IndexedDB v6 store. Note capture time, passage bounds, quote bounds, and relation cue anchors remain separate. Legacy notes retain their stored anchor and get an explicit limited-precision label. Missing media identity can be resolved from the primary asset of the same cataloged version. Stale versions and unavailable assets leave the user's text intact and cannot silently open another edition.

## Map evidence

My Map derives evidence from compatible playback intervals, valid saved passages, explicitly opened relationships, and exact source cues that can be linked to an active deferral. A positive listened overlap marks a passage as heard. This describes recorded exposure, and shorter overlaps can be useful without qualifying for a recommendation. Expand My Knowledge uses the existing recommendation eligibility of at least half a passage heard or an explicit save. Complete Map keeps the complete indexed corpus. One passage can have several evidence states. Suggested and deferred states never assert listening or comprehension.

The projection uses the same consent-filtered session evidence as the existing listener surfaces. Ordinary history still defaults off. In-memory evidence is available within the current app lifetime, and opt-out hides prior durable history through the existing audio engine contract. Explicit saves, discoveries, and deferred records keep their current persistence behavior.

Discovery History reads the existing first-discovery timestamp, relation ID, and entry surface. It can locate available relations, reveal evidence, and replay validated sources. Unknown IDs remain visible as unavailable records. The repository's existing key preserves deduplication. Map selections, library links, and concept drilldowns reuse the corpus and saved records. The map is an evidence view, and no new engine or personal index is stored.

## Verification boundaries

The browser suite uses the two cleared Wikimedia audio recordings and the isolated editorial preview where needed. Catalog video acceptance still requires approved private source records. The local R2 test runner requires port 5176, which already hosted the owner's review server. On port 5177, the original fixture reproduced a 404. With the `video/` key prefix applied to the temporary fixture, all four tests passed under the same loopback checks. The repository fixture still needs the prefix update. Production output was built into a temporary directory.
