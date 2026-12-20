# My Knowledge Sprint 02

## Baseline and scope

Work started in `muftaraq-unified-branching` on `feature/cloud-infrastructure` at `9c879d6d5a314eb94dd7953c243ce6ac1c59340f`, with the original Cloudflare, Sprint 01, and video integration edits present. The baseline database was IndexedDB v6. The existing Library supported quote annotation and deletion with undo. The deferred store preserved options and checkpoints in dismissed rows. The previous regression run recorded 96 passes, a tablet decision timeout that passed on rerun, and two real-video skips.

APP-07 retains its four tabs and three map modes. It uses the existing source gate, circular graph, relationship engine, recommendations, discovery history, player, Branching Engine V2, and consent-aware session evidence. The private video projection and media authorization remain in their existing review boundary. Real-video activation remains deferred.

The initial interface review found tight spacing in the four-tab mobile header, graph labels that competed for space, and a Library that put suggestions before saved items even when the listener had saves. The functional review identified missing paths for standalone note editing, heard-only suggestions in the empty Library, and explicit recovery of dismissed groups.

## MK-06 — Functional completion

- Standalone notes use the Library’s annotation editor. Saving a valid change preserves the item ID, source, version, media, capture anchor, quotation, and creation time. The edit updates modification time and the text suffix on recognized note deduplication keys. The repository rejects an edit that would collide at the same saved anchor. Empty standalone notes cannot be saved. A quote annotation can be removed explicitly.
- The Library includes eligible listening-based suggestions when it has no saves. Reading a passage, seeking, and deferred state do not contribute coverage. The existing recommendation threshold remains at least half a passage heard or an eligible save. Positive listened overlap still marks heard evidence in My Map.
- Dismissed decision groups are listed in Deferred Exploration. An explicit restore clears the selected group’s tombstone using the current valid source edition and fork. Options, completed states, and stored checkpoints are retained. Historical `laterDives` rows without a recoverable versioned group cannot be restored as new checkpoints.
- Successful personal writes publish the existing revision only after their transaction commits. Failed reads in one evidence source leave independent evidence usable. Failed writes retain the draft or the undo action. Journey coverage distinguishes visits with no recorded listening, partial coverage, and full coverage using the existing interval union.

## MK-07 — Interface refinement

Before the visual changes, the interface was inspected at 1280 px, 768 px, and 360 px, including Arabic RTL and English LTR in light and dark themes. The update gives narrow screens two consistent tab columns and a stronger keyboard focus treatment. The graph retains its geometry, wraps labels by word, highlights selection, and lets keyboard users move through relations with arrow keys and Home or End. The passage list has a search field for navigating denser graphs. The Library puts saved items and their filters before memory and suggestions when saved items exist. Journey cards show dated session links and source availability. Deferred cards include saved duration and progress, and expose recoverable groups separately.

## MK-08 — Collections and personal tags

IndexedDB v7 adds one `libraryLabels` store. Its primary key is an opaque ID and its unique `byKindName` index uses `[kind, normalizedName]`. Collection and tag names have separate namespaces. Normalization handles case, spaces, Arabic diacritics, and common alef variants. Display text retains the user’s spelling. Records carry creation and modification times.

Optional `collectionIds` and `tagIds` arrays on `savedItems` represent many-to-many membership. Each array is deduplicated in the same transaction as its update. Rename preserves the label ID and all assignments. Deleting a label removes that ID from the saved items in the same transaction. Undo after saved-item deletion restores the original item and its existing labels, omitting any label deleted while the item was absent. The upgrade creates the new store and index without rewriting historical rows. A blocked upgrade can be retried once the older connection closes.

My Library supports a collection selection, multiple required tags, the All/Quotes/Ideas filter, and text search together. Reset clears the filters. Local tags stay separate from indexed knowledge concepts. Membership changes preserve note timestamps, source anchors, map links, and discoveries. Collections and tags are device-local explicit organization and remain available when listening-history persistence is disabled.

## Verification commands

- `npm.cmd run typecheck` and `node node_modules/typescript/lib/tsc.js -p tsconfig.worker.json --noEmit`
- `npm.cmd test` and `npm.cmd run worker:test`
- `npm.cmd run test:r2 -- --output=test-results/mk02-r2-final`
- `node scripts/run-browser-tests.mjs --video-fixture --output=test-results/mk02-video-final`
- `node scripts/run-browser-tests.mjs --video-fixture --grep "summary separates|both Axis 14 options persist" --output=test-results/mk02-heard-and-restored`
- `node scripts/run-browser-tests.mjs --workers=1 --retries=0 --output=test-results/mk02-full`
- The production build is checked in a temporary directory for an unchanged public audio index and exclusion of unauthorized private media, metadata, transcripts and subtitles. The Worker media browser cases use isolated Miniflare fixtures. The owner’s R2 review port remains 5176 and fixture tests use 5177.

## Focused acceptance record

- Application and Worker typechecks passed. The application unit suite passed 101 cases and the Worker unit suite passed 63. Upgrade tests covered representative v2, v5, and v6 records, including a blocked v6 upgrade followed by retry. The v6 saved note, discovery, and dismissed checkpoint survived unchanged.
- The five Sprint 02 browser cases passed. Checks included an injected write failure, a partial read failure, normalization and duplicate handling, membership and filters, persistence after reload, 200% text scaling, keyboard focus, and a measured contrast ratio of at least 4.5:1 for the sampled active tabs in both themes. The seven focused Sprint 01 browser cases passed.
- The four local R2 tests, five Worker media tests, and seven authorized video fixture tests passed. Two focused fixture cases checked full decision-record equality before dismissal and after explicit restoration, and verified that Journey shows source and branch listening coverage while the unchosen destination stays outside that history. A 444-passage synthetic projection was used for the larger map check.
- The temporary production build contained 74 files and a byte-identical public audio index. The asset scan found no unauthorized video files, metadata markers, transcripts, subtitles, or private indexes. The existing bundle size warning remains.
- The existing latest-removal undo applies to one saved item at a time. Dismissed legacy rows that lack a versioned decision group remain outside the recovery workflow.

## Final acceptance

| Phase | Result | Evidence |
| --- | --- | --- |
| MK-06 | PASSED | Note and storage failure cases, heard-only recommendations, group restoration, checkpoint equality, and interval-based Journey coverage. |
| MK-07 | PASSED | Four tabs and three map modes in English and Arabic, keyboard traversal, 200% text scaling, and desktop, tablet, and mobile layouts. |
| MK-08 | PASSED | Collection and tag lifecycle, combined filters, many-to-many membership, transaction failure recovery, upgrade, reload, undo, map navigation, and consent behavior. |

The full Playwright run finished in 13 minutes with 102 passes, zero failures, and two skips. Its passes included all five new Sprint 02 browser cases and all seven Sprint 01 cases, plus the player and Branching Engine V2 regressions. The previous tablet decision timeout did not recur. The skipped tests require real local review video sources. Real-video playback remains deferred by owner instruction. The authorized synthetic video fixture suite passed separately.

The branch remained `feature/cloud-infrastructure` at `9c879d6d5a314eb94dd7953c243ce6ac1c59340f`, with the original uncommitted work and an empty staging area. The owner’s server remained listening at `127.0.0.1:5176`. `git diff --check` passed with working-copy line-ending conversion notices. The results are ready for owner review before Sprint 03.

## Screenshots

Screenshots are local Playwright output under `test-results/` and show authorized audio or synthetic video fixtures.

| View | Before interface refinement | After interface refinement |
| --- | --- | --- |
| My Knowledge Map | [Desktop](../test-results/mk02-functional/my-knowledge-renders-the-f-226d1-top-tablet-and-mobile-sizes-desktop-1280/desktop-en-map.png) | [Desktop](../test-results/mk02-acceptance-final/knowledge-sprint02-all-fou-7edd2-s-desktop-tablet-and-mobile-desktop-1280/desktop-0.png) · [tablet dark](../test-results/mk02-acceptance-final/knowledge-sprint02-all-fou-7edd2-s-desktop-tablet-and-mobile-desktop-1280/tablet-0.png) · [larger mobile RTL map](../test-results/mk02-video-final/video-knowledge-Home-and-E-50687-dable-in-English-and-Arabic/fixture-complete-map-mobile-rtl.png) |
| My Library | [Desktop](../test-results/mk02-functional/my-knowledge-renders-the-f-226d1-top-tablet-and-mobile-sizes-desktop-1280/desktop-en-library.png) | [Desktop](../test-results/mk02-acceptance-final/knowledge-sprint02-all-fou-7edd2-s-desktop-tablet-and-mobile-desktop-1280/desktop-1.png) · [mobile RTL dark](../test-results/mk02-acceptance-final/knowledge-sprint02-all-fou-7edd2-s-desktop-tablet-and-mobile-desktop-1280/mobile-1.png) |
| My Knowledge Journey | [Desktop](../test-results/mk02-functional/my-knowledge-renders-the-f-226d1-top-tablet-and-mobile-sizes-desktop-1280/desktop-en-journey.png) | [Listening evidence](../test-results/mk02-heard-and-restored/video-knowledge-summary-se-c0f8a-he-unchosen-destination-out/fixture-journey.png) |
| Deferred Exploration | [Desktop](../test-results/mk02-functional/my-knowledge-renders-the-f-226d1-top-tablet-and-mobile-sizes-desktop-1280/desktop-en-deferred.png) | [Restored decision](../test-results/mk02-heard-and-restored/video-player-both-Axis-14--c3688-from-their-destination-cues/restored-decision.png) · [mobile RTL dark](../test-results/mk02-acceptance-final/knowledge-sprint02-all-fou-7edd2-s-desktop-tablet-and-mobile-desktop-1280/mobile-3.png) |
| Collections and tags | | [Desktop organization](../test-results/mk02-acceptance-final/knowledge-sprint02-collect-b997e-o-and-preserve-the-map-link-desktop-1280/organization-desktop.png) · [multiple assignments](../test-results/mk02-acceptance-final/knowledge-sprint02-collect-b997e-o-and-preserve-the-map-link-desktop-1280/multiple-assignments.png) · [mobile RTL](../test-results/mk02-acceptance-final/knowledge-sprint02-collect-b997e-o-and-preserve-the-map-link-desktop-1280/organization-mobile-rtl.png) |

## Sprint 02 changed files

- `docs/MY_KNOWLEDGE_SPRINT_02.md`
- `src/features/branching/DeferredExploration.tsx`
- `src/features/home/PersonalPath.tsx`
- `src/features/home/personalPathData.ts`
- `src/features/knowledge/KnowledgeMap.tsx`
- `src/features/knowledge/KnowledgeRelations.tsx`
- `src/features/knowledge/LibraryOrganization.tsx`
- `src/features/knowledge/MyKnowledge.tsx`
- `src/features/knowledge/PlayerKnowledge.tsx`
- `src/features/knowledge/components.tsx`
- `src/features/knowledge/personalMap.ts`
- `src/features/knowledge/saveActions.ts`
- `src/features/knowledge/useKnowledge.ts`
- `src/features/player/audioEngine.ts`
- `src/locales/ar.ts`
- `src/locales/en.ts`
- `src/pages/app/KnowledgePage.tsx`
- `src/services/db/database.ts`
- `src/services/repositories/branchingRepository.ts`
- `src/services/repositories/knowledgeRepository.ts`
- `src/stores/knowledgeRevision.ts`
- `src/types/knowledge.ts`
- `tests/e2e/knowledge-sprint02.spec.ts`
- `tests/local-r2/video-knowledge.spec.ts`
- `tests/local-r2/video-player.spec.ts`
- `tests/unit/branchingV2.test.ts`
- `tests/unit/knowledgeSprint02.test.ts`
