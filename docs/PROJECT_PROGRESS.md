# MUFTARAQ — Project Progress

## Unified Branching V2 · 2026-12-16

The development branch extends the existing player and BranchGraph for same-recording and cross-recording return paths, divergent paths, and independent deferred exploration. It adds versioned media coordinates, ordered session evidence and consent-aware persistence. Home and My Knowledge show actual visits. Personal Summary reports the full session's played ranges, including branches, with source approval separated from playback evidence. The historical audit remains in Noha's original local working directory. The three local-review videos and axis-14 acceptance remain outstanding.

[Architecture and commands](BRANCHING_V2.md) · [Test results](audit/BRANCHING_V2_TEST_RESULTS.md)

> Continuity file. Read this first in any new session, then `docs/spec/README_AI.md`.
> Last updated 2026-12-14 · APP-03 and SM-02 run with a real-audio editorial preview. The published recording remains available in Free Listening.

## Phases (Master Specification ch.18)

| # | Phase | Status |
|---|---|---|
| 01 | Foundation | ✅ Approved by user (initially), hub redesigned on request |
| 02 | Player (SM-01, APP-01/02/03, global audio, mini player) | ✅ Done — runs on real CC BY-SA audio (see "Real audio" below) |
| 03 | Branching (SM-02) | Engine implemented. CC BY-SA real-audio draft in local review. Editorial approval and catalog publication pending under AUD-08. |
| 04 | Personal knowledge (SM-07, APP-04, APP-07) | Pending |
| 05 | Journeys & AI (SM-04, SM-06, APP-05, APP-06) | Pending |
| 06 | Studio content (ST-01, ST-02, SM-09, SM-12) | Pending |
| 07 | Review & publish (SM-14) | Pending |
| 08 | Analytics (ST-03, SM-10) | Pending |
| 09 | Archive & opportunities (ST-04, ST-05) | Pending |
| 10 | Governance & commercial (ST-06, APP-08 subscription) | Pending |
| 11 | Integration QA | Pending |
| 12 | Demo | Pending |

Screen → phase mapping in `src/data/screens.ts` is **our proposal**; the spec only names module phases.

## Knowledge layer — memory, linking, assistant, discovery (2026-12-14)

Built on `feature/noha-ui` without removing features. Everything reads one offline **knowledge index** generated from real transcripts.

| Area | Status | Behaviour |
|---|---|---|
| Pipeline `scripts/knowledge/` | Functional (local, offline, no API key) | `ingest_episode.py`: audio/video + human `meta.json` (source, licence) → mono MP3 + Whisper transcript. `build_index.py`: passages (verbatim cues + exact timings), concepts, cross-episode relations → `public/knowledge/index.json` + `src/data/knowledge/catalog.json` (new episodes join the catalog automatically). Models: faster-whisper-small, paraphrase-multilingual-MiniLM-L12-v2 (centred embeddings), mDeBERTa-v3 XNLI (MIT) on the closest sentence pair. |
| Content | Real, CC BY-SA 4.0 | `CC-WMEG-01` ingested (367 cues) + `CC-WMEG-02` (254 cues, Noha's transcript). 79 passages. |
| Player — save | Functional | "What is being said now" (verbatim cue), save quote (cue text + timing) or note an idea; no pause; deduplicated; session-linked. |
| My Knowledge (APP-07) | Functional | Saved quotes/ideas with source, timing, listen-from, notes, search, type filter, delete + undo; links between saves (same moment / shared concepts / cross-episode relation) with reason; "From your memory" resurfacing. IndexedDB v3 (`savedItems`, `discoveries`, `dismissedSuggestions`; v2 data untouched). |
| Explore (APP-05) | Functional | Transcript search across all episodes (BM25 + near-spelling tolerance for ASR errors), recurring concepts, knowledge map (episode arcs, relation chords, dashed = unreviewed) + accessible relation list with "why linked", both evidence sentences and timings. |
| Muftaraq AI (APP-06) | Functional (retrieval, no generative model) | Answers only with verbatim quotes + timings grouped by episode, measured agreements/differences, related topics; refuses without evidence (≥ 50 % of question words). Noha's draft handoff kept. |
| Journey summary (APP-04) | Functional | Actually-heard time and coverage (interval union), topics passed, items saved in the session, relations discovered/available, next idea. |
| Next idea (user-requested feature 8) | Functional | From passages heard ≥ 50 % or saved, follow a measured relation to an unheard passage in another episode; different > complementary > similar; saved seeds weigh more; reason shown; dismissible. |

**Honest limitation — relation types.** On these two Egyptian-dialect episodes (same podcast, Whisper-small transcripts) the NLI model never exceeds 0.31 entailment / 0.24 contradiction, so only *complementary* relations are produced (5 after quality gates; raw passage cosine was ≈ 0.99 for unrelated text until centring). Similar/different cases need (a) diverse, clearer episodes — the user is sending them — and/or (b) an LLM classifier at build time (needs an API key; not added). Concept extraction on noisy dialect still yields some filler words.

Verification: Vitest 79/79 (11 new knowledge tests). Playwright: Noha's 58/58 unchanged + 6 new knowledge tests (save → retrieve → note → delete/undo, Explore relation explanation, assistant multi-episode answer + refusal, next idea, journey summary). Changed tests (justified by new real behaviour): summary not-found heading, second real episode in catalog/related content.

## Real recording editorial review (2026-12-14)

The complete `CC-WMEG-02` MP3 was transcribed locally into 254 automatic cues with word timings. The draft has nine semantic chapters, 12 version-linked knowledge candidates and two decision points with two Branch & Return options each. Every range references the same licensed recording. The draft is on the isolated review origin at port 5174. The published `CC-WMEG-02-v1` uses its five existing chapters and Free Listening. [Review, source, raw outputs and approval checklist](REAL_AUDIO_REVIEW.md)

Verification passed 68 unit tests and 58 Edge browser tests. Ten browser cases exercise the real-audio draft at 360px and 1280px. TypeScript and Vite builds passed, and the production build excluded the draft even when invoked with the review mode name.

## Editorial Player APP-03 and Branching SM-02 (2026-12-14)

| Region | Status | Behavior |
|---|---|---|
| 1–2. Header and identity | Functional | Return to Details, program, cover, episode identity, verified catalog metadata and current context. |
| 3. Listening mode | Functional, branching verified with synthetic audio | Free plays continuously. Interactive is offered when the content version has a valid and locally authorized graph. Switching mode preserves the session. |
| 4–5. Segment and timeline | Functional | Segment number, title, progress and source. The timeline separates original time from branch media time. Evidence reports wall time and unique original coverage separately. |
| 6–7. Transport and speed | Functional | Existing global audio, play/pause, seek, ±15 seconds, replay, errors and seven rates from 0.5× to 2×. |
| 8. Knowledge context | Integration-ready | The panel can render versioned, source-backed records for the active original segment. The present catalog provides attribution and neutral chapter titles. |
| 9. Fork indicators | Verified with synthetic audio | Authored markers and textual states for upcoming, passed, pending, chosen, continued, deferred and previously explored forks. Future option titles stay inside decisions and the explicit Details preview. |
| 10. Decision panel | Verified with synthetic audio | Accessible choices with purpose and duration, continue original, defer, editable timer defaults and separate manual/timeout recording. |
| 11–12. Current path and return | Verified with synthetic audio | Readable actual decisions and current clip. Multi-clip paths can return at the authored anchor or end independently. |
| 13. Deferred exploration | Functional locally, verified with synthetic audio | Deduplicated fork records, per-option coverage, resume and dismissal from the Player, Home and Details. An independent exploration preserves the original checkpoint. |
| 14. Save context | Integration-ready | The player provides a typed position and existing evidence records for later save actions. The knowledge-library phase supplies writes and notes. |
| 15. AI and voice | Editable text draft functional, remaining integrations pending | Carries the content version and current listening anchor into the existing draft. Voice capture, retrieval, answers and agent execution belong to Phase 05. |
| 16. Listening balance | Functional with simulated Free plan | Device-local 30-minute daily allowance based on actual playing time, with pause and progress preservation at exhaustion. |
| Mini Player, Home and Details | Functional | Persistent Mini Player identifies waiting decisions and branch context. Home can resume the active session. Details enables interactive entry and reveal of authored branches only for eligible content. |

See [Branching architecture and verification](BRANCHING.md) for the transition rules, privacy choices, evidence and acceptance mapping. The production catalog still has one playable recording, `CC-WMEG-02`, and zero authorized graphs. The five existing neutral segments and the CC BY-SA media attribution remain the source of truth for that recording.

- Verification passed 62 Vitest tests and 48 Playwright tests in Edge, including 20 APP-03 cases at 360px and 1280px. The decision flow was exercised at 200% root text size with the timer off and keyboard selection. Manual real-player reflow checks covered ten widths from 360px to 1440px at 100% and 200%.
- TypeScript and the Vite production build passed. Vite reports a 534.24 kB main JavaScript chunk (173.87 kB gzip). The 19 local screenshots cover the real player, unavailable audio, the Mini Player and clearly labelled synthetic branching states.

## Editorial Content Details APP-02 (2026-12-13)

| Region | Status | Data and behavior |
|---|---|---|
| Context header, cover, identity and metadata | Functional | The App shell remembers the opening Home URL, including search and category. Direct or missing IDs link back to Home. The hero uses the catalog’s shared cover, description, available metadata and verified media attribution. Original and platform publication dates are separate and display only if present. |
| Capabilities and playback | Functional with simulated Free plan | Real audio, the active mode, completed or partial progress, quota exhaustion and unavailable recordings are shown according to catalog and player state. The active episode opens in the existing player without resetting it. Replay records a fresh session. Resume matches the immutable version. Supported text records can use the read action when present. |
| Quick actions and source reference | Functional for the public prototype record | Original source, complete licence attribution and a canonical page link are available. The link excludes tab state, AI drafts and listening data. Saving and related personal knowledge actions depend on Phase 04. |
| Tabs and Overview | Functional | Three localized, keyboard-operable tabs preserve the loaded player. The Overview separates the catalog description, source attribution and any explicitly attributed editorial or AI overview. |
| Content segments | Functional | The existing five neutral timed segments have separate bounded and continue-from actions. Bounds survive a manual pause. Chapter coverage uses intervals from the displayed listening session, not the seek position. |
| Topics, knowledge and branch preview | Integration-ready | Program categories lead to the existing Home filter. Typed view records support source IDs and versions, strength of evidence and an explicit reveal for authored branches. The current catalog has no verified knowledge index or authored branch options. |
| Related content and journeys | Functional catalog relationships, integration-ready journeys | The shelf labels same-program or shared-category relationships and excludes the current item. Confirmed knowledge or archive links can be supplied later. A shared Journey card can show confirmed episode links when the journey module provides data. |
| MUFTARAQ AI context | Functional draft handoff, integration-ready answers | Suggested questions are based on the title. APP-06 receives the canonical content ID and version, validates the context and exposes an editable draft. Scope-aware retrieval, submission, answers and commercial usage remain pending. |

The licensed recording and neutral titles are unchanged. Only its verified Arabic language was added as seed metadata. No new transcript, voice, graph, personalised summary, artificial quote, speaker attribution, audio asset or publication date was introduced. Production rights enforcement, consent and retention, durable offline playback, final quota policy and version-aware historical access remain outside the local prototype.

- Verification: `npm test` passed 52 tests. `npm run test:e2e -- --workers=1` passed 28 tests in Edge, including 10 APP-02 cases across 360px and 1280px, plus regression coverage for Home, Player and Studio. Reflow checks at nine widths between 360px and 1440px covered 100% and 200% root text sizing, and nine local screenshots cover the requested languages, themes and content states.
- `npm run build` passed TypeScript compilation and Vite production bundling. Vite reports a 513 kB main JavaScript chunk, approximately 168 kB gzip. The accessibility work covers keyboard and browser checks. A full WCAG audit remains pending.

## Editorial Home APP-01 (2026-12-13)

| Section | Status | Data and behavior |
|---|---|---|
| App header | Functional profile entry, integration-ready notifications | Home reuses the App shell and shows the notifications availability on demand. The notification service and unread counts are pending. |
| Search and categories | Functional | The existing catalog supports Arabic and English keyword search across titles, episode descriptions and program names. It strips Arabic diacritics and tatweel. Category and query parameters survive normal back navigation. Voice and semantic retrieval remain separate work. |
| Balance and hero | Functional with simulated plan | Home shows actual remaining seconds, quota warnings and the prototype Free plan. The first playable catalog item is featured consistently. Playback uses the global engine and the source and details actions stay visible. |
| Continue Listening | Functional | The shelf uses committed IndexedDB progress, preserves position and session on resume, and excludes completed and unplayable content. New listeners have no history shelf. The engine reloads persisted balance on a client date change. |
| Editor’s picks and program index | Functional editorial selection | The shelf uses three selected catalog IDs. The index groups available catalog records by program. Personalization requires consent and a recommendation source. |
| Deferred exploration | Integration-ready | The component accepts a deferred item and its independently tracked options when Branching provides them. The current page explains availability. |
| Knowledge journeys | Integration-ready | The section displays the planned duration choices. It can link with a duration when a builder route exists and display journeys when the module supplies them. |
| Explore knowledge | Integration-ready | The Explore route is reachable. Indexed concepts, ideas, verified quotes and relationships require record-level sources before appearing on Home. |
| Trending | Production/data TBD | Trending remains hidden until eligible engagement metrics support ranking. The compact content row can display a real rank when supplied. |
| Recently added | Integration-ready | `platformPublishedAt` is optional and separate from original source dates. The current catalog has no platform publication dates. The section explains that state and will order dated records when available. |
| MUFTARAQ AI | Functional draft handoff, integration-ready assistant | Suggestions open as editable drafts on APP-06. Chat, answers, voice, agent execution and AI usage remain pending. |
| Artwork and layout | Functional | Eight original ImageGen illustrations are stored as optimized local WebP files. Stable content IDs link artwork across Home, Details and Player. Program/category art reuses the appropriate topic family. New IDs and missing images fall back to procedural artwork. |

The Free quota still uses the device calendar. Account-based quota, durable cross-device history, rights checks beyond the seeded licensed asset, and the production commercial model remain open. See the Decision Log and pending phases below.

- Verification: `npm test` passed 46 tests, including catalog discovery and published dates. `npm run test:e2e -- --workers=1` passed 18 tests in Edge, covering Home at 360px and 1280px, saved progress, quota rollover, replay, Details, Player, and Studio navigation.
- `npm run build` passed TypeScript compilation and the Vite production build. Vite reports a main JavaScript chunk of approximately 503 kB (165 kB gzip).

## Phase 01 — what is done

| Item | Spec reference | Status |
|---|---|---|
| React 19 + TS + Vite 8 + Tailwind 4 project | ch.18 | Real |
| Design tokens (color light/dark, type scale, radius, spacing, motion, z-index, layout) | ch.15 | Real — `src/styles/tokens.css` |
| Fonts IBM Plex Sans Arabic + Inter, bundled locally | ch.15 | Real |
| Arabic/English, RTL/LTR, central translation keys, terminology | ch.11, ch.15 | Real — `src/locales/` |
| Theme system/light/dark, no flash on load | ch.11, ch.15 | Real |
| Preferences persisted in LocalStorage | ch.18 | Real |
| Route registry for 14 primary screens + welcome + 404 | Screen_Registry.csv | Real |
| App shell: header, 5 tabs (bottom bar <1024, rail ≥1024), repeat-tap scrolls top, safe areas | ch.11 | Real |
| Studio shell: sidebar 248/72 collapsible, 64px top bar, breadcrumbs, workspace switcher, mobile drawer | ch.11 | Real |
| Workspace switch keeps section | ch.11 | Real (unsaved-change guard: later, nothing editable yet) |
| Shared components: Button/ButtonLink, IconButton, SegmentedControl, StateView, Loading, PageHeader, ScreenScaffold, Logo | ch.14 | Real |
| UI states: not found, route error, unknown workspace, loading | ch.14 | Real (other 12 states arrive with their features) |
| Original logo (wordmark + app mark) | ch.15, AUD-09 | Extracted from presentation PDF, unchanged |
| Profile: language + theme settings, open Studio | APP-08 | Real (rest of APP-08 is Phase 10) |
| Other 13 screens | — | Honest scaffold: title, purpose, phase, route, linked features. **No mock data.** |
| Welcome page | /auth/welcome | Real entry; **sign-in/registration (UF-01) not built** and says so |

Not built in Phase 01 (by design): audio, branching, IndexedDB/repositories, seed dataset, AI (mock provider), auth/onboarding, React Flow, Recharts.

## Hub redesign + platform personalities (after Phase 01 review)

User asked for three distinct surfaces with one identity:
- **Shared hub** (`/auth/welcome`, `src/features/hub/`): large logo; the entry choice *is* a fork point (`ForkChooser`) — hovering/focusing a platform lights its branch; 4-step "How it works" from the presentation (real sequence → numbered); platforms overview built from the real nav config. Identity markers: App = brand rose, Studio = brand blue (decorative only).
- **App** (`data-surface="app"`): immersive and comfortable — 16px base, rounder surfaces, covers, persistent mini player.
- **Studio** (`data-surface="studio"`): compact workbench — 14px base, tabular numbers, crisp lines.

## Phase 02 — Player (what is done)

| Item | Spec | Status |
|---|---|---|
| One global audio instance outside React (`audioEngine.ts`) | SM-01, AT-01 | **Real** (HTML Audio API) |
| Transport state separate from pause reason (`playerStore.ts`) | APP-03 | Real |
| Play/pause, seek (range input), ±15 s, speeds .5–2 | APP-03 | Real |
| ListeningInterval recording; seek/pause/buffering split intervals; seek never counted | SM-01, UF-03 | Real (IndexedDB) |
| Interval union util for later summary | APP-04, AT-11 basis | Real (unit-tested); summary UI is Phase 04 |
| Resume checkpoint every 5 s + on pause; resume restores session; "from start" = new session | APP-01/02/03 | Real |
| Mini player restored (paused, no autoplay) after reload | ch.11 | Real |
| Free daily allowance 30 min, wall-clock playing time only, stops at exhaustion, progress kept | ch.03, AT-21 basis | Real (plan itself simulated; always Free) |
| App → Studio pauses personal playback, no auto-resume | ch.11 | Real |
| Home: balance, continue listening (real progress only), programs + episodes, quick play | APP-01 | Real (seed data) |
| Content Details: identity, type, duration, play/resume/replay, description, bounded segment playback, unavailable state | APP-02 | Real (seed data) |
| Player page: cover, mode label (Free Listening), current segment, timeline with segment ticks, controls, speed, segment list, balance, state messages | APP-03 | Real |
| IndexedDB repository layer (`services/db`, `services/repositories`) | ch.18 | Real |
| Seed catalog: 3 programs, 6 episodes, 6 categories, EP-001 6 segments + `validateCatalog()` | ch.17 | Fictional data, validated |
| Playable audio | AUD-08 | ~~Test signal~~ removed → real CC BY-SA episode `CC-WMEG-02` (see "Real audio") |
| EP-001…006 (fictional) | — | No audio → shown as "audio not available yet", cannot play |

Deliberately **not** in Phase 02 (later phases): forks/interactive mode/deferred (03), summary/save/library (04), search/journeys/AI/voice (05), consent gating of history (with onboarding), notifications, Plus plan.

Phase 02 files: `src/types/{media,listening}.ts`, `src/data/seed/catalog.ts`, `src/services/db/database.ts`, `src/services/repositories/{catalog,listening}Repository.ts`, `src/features/player/*` (audioEngine, playerStore, listeningMath, MiniPlayer, PlayPauseButton, Timeline, PlayerBits), `src/features/content/*` (ContentCover, ContentCard, ContentRow, useProgress), `src/hooks/useLocalized.ts`, pages Home/ContentDetails/Player, `tests/unit/listening.test.ts`, `tests/e2e/player.spec.ts`. Added dev dep: `fake-indexeddb` (IndexedDB in unit tests).

## Files created

```
index.html                 pre-paint theme/dir script, meta
vite.config.ts             Vite + React + Tailwind + Vitest config, @ alias
playwright.config.ts       E2E on installed Edge (msedge), 360px + 1280px
docs/spec/                 copy of the approved handoff package + presentation PDF
docs/PROJECT_PROGRESS.md   this file
public/favicon.png         from the original app mark
src/main.tsx               entry: fonts, CSS, RouterProvider
src/styles/tokens.css      ALL design tokens (edit colors here)
src/styles/index.css       Tailwind mapping of tokens, base styles, pressable/brand-path utilities
src/locales/ar.ts, en.ts   ALL UI text (edit copy here), types.ts, index.ts
src/stores/preferencesStore.ts   Zustand: locale, theme, sidebar (persisted)
src/hooks/                 useT (translate), useApplyPreferences, useDismiss
src/routes/                paths.ts (URL registry), navigation.ts (tabs/sections), router.tsx (route tree)
src/data/screens.ts        screen registry (synced with CSV by a test)
src/data/seed/workspaces.ts  fictional WS-001 / WS-002
src/layouts/               RootLayout, app/AppShell+AppNav, studio/StudioShell+Sidebar+Drawer+WorkspaceSwitcher
src/components/            ui/, brand/, feedback/, layout/, preferences/
src/pages/                 app/ (8), studio/ (6), auth/Welcome, system/NotFound+RouteError
tests/unit/                locales, screens↔CSV, preferences, routing (Vitest)
tests/e2e/foundation.spec.ts  Playwright smoke
```

## Libraries

Runtime: react 19.3, react-dom, react-router 8.5, zustand 5.1, motion 15 (the current name of Framer Motion), lucide-react 1.88, @fontsource/ibm-plex-sans-arabic, @fontsource-variable/inter.
Dev: vite 8.4, @vitejs/plugin-react 6, typescript 7.0, tailwindcss 4.3 + @tailwindcss/vite, vitest 5.1, jsdom, @testing-library/react + jest-dom + user-event, @playwright/test 1.65.
Deferred to their phase: React Flow (graphs), Recharts (analytics), idb/IndexedDB (repositories).

## Skills used (Phase 01)

| Skill | Use | Note |
|---|---|---|
| ui-ux-pro-max | priority checklist (a11y, touch 44px, contrast, nav ≤5 tabs) | **Partial**: only SKILL.md installed; `scripts/search.py` and `references/` missing, so no database search ran |
| frontend-design | design plan, signature element, copy tone | SKILL.md only (sufficient) |
| vercel-react-best-practices | lazy route splitting, narrow Zustand selectors, no inline components | Quick reference only; `rules/` + `AGENTS.md` missing |
| vercel-composition-patterns | explicit variants, shared shells, children composition | Quick reference only; `rules/` missing |
| emil-design-eng | motion tokens/curves, press scale 0.97, drawer curve, reduced motion | Complete |
| web-design-guidelines | review pass; fixed 5 findings | Complete (references present) |

## Design & code decisions

1. **Project location**: `C:\Users\Hanoof\develop\muftaraq` — the session started inside a Unity `Assets` folder; a Node project there would be imported by Unity.
2. **Colors**: spec ch.15 values used exactly. Accessible derived variants added (spec allows): light filled button/link `#3461D1` (white text 5.56:1; spec `#5285FF` gives 3.41:1), dark button `#5285FF` + dark text (5.69:1); `-ink` text variants for success/warning/error/AI. Measured ratios: ink 17.8/16.3, muted 8.9 (dark) / 5.3 (light).
3. **Presentation vs spec colors differ**: the PDF uses a soft blue→lavender wash; the spec defines `#5285FF → #8961F5 → #D85DB1`. **Spec adopted**; raised to user.
4. **Logo on dark**: the wordmark is dark grey; recolouring is not allowed, so dark mode shows the app mark instead. A light/white official wordmark is requested from the user.
5. **Signature element**: the brand gradient appears only as the thin "path" line marking the active nav item, and the welcome fork-path drawing (solid = chosen, dashed = unexplored, matching the spec's graph convention). No gradient backgrounds.
6. **Default language** follows spec ch.11 ("device-supported else Arabic"): an English Windows shows English first.
7. **Scaffold pages** show real status instead of fake content (spec ch.16/19).
8. Routes are lazy-loaded per page.

## Open issues / blockers

| ID | Issue | Impact |
|---|---|---|
| AUD-08 | One licensed episode with full automatic transcription, candidate knowledge, nine proposed chapters and two review forks. The draft uses original CC BY-SA ranges. | Human listening review, version-specific editorial approval and publication pending |
| AUD-06 | Daily reset timezone TBD | We use the device's local calendar date |
| CONSENT | History consent (spec) not built yet; progress/intervals are stored locally regardless | Gate with onboarding/privacy consents |
| ASSUME | Program → workspace ownership (Afaq→WS-001, others→WS-002) is our assumption | Confirm |
| SKILLS | emil-design-eng references a missing `choreograph` skill | Minor |
| AUD-09 | Logo only as raster from a PDF (JPEG-ish edges), no SVG, no light version | Visual quality; dark-mode wordmark |
| SKILLS | ui-ux-pro-max / vercel skills missing support files | Reduced guidance depth |
| AUD-02/13 | Per-control copy and exact supporting layouts unavailable | Copy is ours, flagged as provisional |
| — | Main JS bundle 461 kB (152 kB gzip), mostly motion + router | Review in Phase 11 |
| — | Contrast measured for token pairs only; full WCAG audit not done | AT-24 partial |

## Real audio (replaces the test signal — user decision 2026-12-05)

- arab48.com episode requested by the user: site blocked on the user's network (TLS reset / HTTP 403 via ISP); found in its official RSS (Podbean) but marked "All rights reserved" → **not used**. User chose an openly licensed Arabic podcast instead.
- Internet Archive rejected as a source: licences are self-declared and visibly wrong on many items.
- Chosen: **Egypt Wikimedians User Group podcast, episode 2 (with Seif El-Din)**, Wikimedia Commons, **CC BY-SA 4.0** (own work of the uploader), Arabic, 24:54.
- Processing: 240p derivative downloaded; audio track extracted to `public/audio/cc/wikimedia-egypt-podcast-ep02.mp3` (mono, 44.1 kHz, 64 kb/s, 11.96 MB) with PyAV in an isolated scratch venv. Attribution: `public/audio/cc/ATTRIBUTION.md` + in-app **Source Reference** panel (author, licence link, changes, source link).
- Seed: new real program `PRG-WMEG` + content `CC-WMEG-02` (`origin: 'real'`); 5 neutral timed parts (titles pending listening review — we don't invent what is said). Spec fictional records (EP-001…006) kept with **no audio**. Test signal file deleted; `validateCatalog` now also rejects audio without complete attribution and fictional content with audio.
- Rejected candidates: Whose Voices? ep.12 (CC BY-SA but in English); Arabic Spoken Wikipedia files (CC BY-SA, but 1–2 min article readings, not a podcast).
- Tests after the switch: Vitest 42/42, Playwright 9/9 (real MP3 playback, seek, resume, allowance).

## Test results — Phase 02 (2026-12-05)

- `tsc -b`: 0 errors · `npm run build`: success (main JS 487 kB / 160 kB gzip)
- Vitest: **40/40 passed** (+ seed validation, interval union, allowance, clock/segments, IndexedDB repository incl. concurrent usage updates)
- Playwright on Edge: **9/9 passed**, incl. real playback: position advances, continues across tab navigation (AT-01), mini player, +15 s jump not recorded as heard, usage ≈ wall-clock not media jump, resume after reload, mini player restored after reload, 2× speed, Studio pauses playback, allowance exhaustion stops playback (AT-21 basis)
- Visual check (screenshots 1280 light/dark, 375 dark): hub, home, details, player; fixed: speed labels flipping in RTL, sparse desktop home
- Spec ATs formally still NOT RUN as full acceptance tests (AT-01/AT-21 partially covered above)

## Test results — Phase 01 (2026-12-05)

- `tsc -b`: 0 errors
- `npm run build`: success
- Vitest: **30/30 passed** (locale parity + terminology, screen registry ↔ CSV, preferences persistence, 14 routes render, 404, unknown workspace, tab navigation, language → RTL/LTR, dark theme, workspace switch keeps section)
- Playwright (Edge, 360px + 1280px): **6/6 passed** (welcome → App → tabs in RTL without horizontal scroll, preferences survive reload, Studio reaches all sections incl. mobile drawer)
- Manual browser check: welcome (en/ar), App mobile RTL, Studio desktop dark, collapsed sidebar, mobile drawer.
- Spec acceptance tests AT-01…AT-25: **NOT RUN** (their features don't exist yet); AT-24 (RTL/LTR + themes) partially covered.

## Next step

For real-content activation, review the timed audio ranges and transcript against the approval checklist. The review version, licensed range attribution and authored routes are available for that review. Phase 04 Personal Knowledge remains a separate implementation phase.
