# Knowledge layer — analysis and plan (branch `feature/knowledge-memory`)

Status: **implemented on `feature/noha-ui` (2026-12-14)** — see PROJECT_PROGRESS.md "Knowledge layer". This file keeps the original analysis.

Goal (user brief): turn MUFTARAQ from a listening app into a place where knowledge is extracted, linked across episodes, remembered and rediscovered — without rebuilding or removing anything that exists.

## 1. What exists today (verified in code)

| Area | State | Reusable for the knowledge layer |
|---|---|---|
| Global audio engine, sessions, actual listened intervals, deferred exploration | Functional (IndexedDB v2: sessions, intervals, progress, balance, branchCheckpoints, deferred) | Intervals = proof of what the user actually heard → basis for memory and "unexplored" |
| Branching engine (forks, Branch & Return, divergent, timer, defer) | Functional, tested with synthetic audio; **zero graphs in production** | Branch clips already carry their own `media` + licence → can point to **other episodes** |
| `KnowledgeRecord` type (quote/concept/topic/idea/relationship with evidence + origin) | Type + rendering only; **no data source in production** | Shared record shape for all five features |
| Editorial draft for `CC-WMEG-02`: 254 Whisper cues, 9 chapters, 12 knowledge candidates | Review build only, `candidate-unreviewed` | Evidence model (cue ids, ms ranges) to extend to more episodes |
| Home search (Arabic normalization), categories, related content by program/category | Functional over catalog metadata only | Extend normalization to transcript retrieval |
| AI page (APP-06) | Editable draft handoff only, no answers | Entry point for the multi-source assistant |
| My Knowledge (APP-07), Explore (APP-05), Summary (APP-04) | **Scaffolds** (no function) | Main integration surfaces |
| Libraries | No graph lib (React Flow not installed), no search/embedding lib | Add only when a phase needs it |

## 2. Hard constraints found

1. **Content (blocking for linking):** only **one** real episode has audio + transcript (`CC-WMEG-02`). EP-001…006 are fictional records without audio or text — they cannot be linked "based on actual content". Cross-episode features need ≥ 2 real transcribed episodes. Available now under the same licence (CC BY-SA 4.0): episode 1 of the same podcast (29:43, Arabic). Both episodes discuss volunteering on Wikimedia, so *similar/complementary* links will be real, but *opposing viewpoints* (the "AI benefits vs risks" example) need more diverse licensed content.
2. **AI service:** the app is frontend-only; the spec forbids keys in the frontend and requires a replaceable mock provider that never invents sources. Options:
   - **A. Retrieval, no LLM (runtime):** Arabic-normalized lexical retrieval over transcript cues → answers are *excerpts with timestamps from several episodes*, grouped by episode. Real, honest, offline.
   - **B. Offline local models at build time:** a small multilingual embedding model (run locally, like Whisper) pre-computes cue/concept similarity shipped as static data → real semantic links, no runtime service or key. Needs a one-time model download (~100–500 MB) on the developer machine.
   - **C. Hosted LLM via a backend:** synthesized prose answers, comparisons and "what if" reasoning. Needs a backend, an API key and a paid service → **user decision**.
3. **Relation types:** *similar* can be computed; *complementary / different viewpoint / contradiction* need judgment → either human editorial authoring (drafted, labelled, reviewed) or option C. They must never be shown as verified without review.
4. **Spec rules that shape features:** no inference of mastery (→ "test my understanding" is a private self-check, no score stored as mastery); notifications need consent (→ in-app knowledge reminders on Home first); summaries only from actually listened intervals; automatic transcript errors (Egyptian dialect) → quotes shown as *automatic, unreviewed* until a listener confirms them.

## 3. Proposed phases (each additive, each tested, existing tests must stay green)

| # | Phase | Integrates into | Real behaviour delivered |
|---|---|---|---|
| K0 | Knowledge data foundation | — | Transcribe episode 1 (existing Whisper script); `knowledgeRepository` + IndexedDB v3 stores (`savedItems`, `notes`, `links`) added without touching v2 stores; static knowledge index per episode (cues, concepts, evidence) with review status |
| K1 | Personal knowledge memory | Player, My Knowledge (APP-07), Home | Save idea/quote at the current timestamp (no pause), deduplicate, notes, collections; auto-link a new save to earlier saves and episodes sharing concepts; "from your memory" resurfacing on Home based on age + relation |
| K2 | Cross-episode linking + knowledge map | Details, My Knowledge map, Explore map | Concept links between episodes with evidence on both sides, jump to exact timestamps; interactive map (React Flow) with list alternative; four isolated graph scopes per spec |
| K3 | Multi-source assistant | Muftaraq AI (APP-06) | Question → retrieval across all transcribed episodes → cited excerpts with timestamps, per-episode grouping, related concepts; explicit "no evidence" state; never invents quotes |
| K4 | Smart knowledge journey (forks to other episodes) | Player decision panel, Details | Fork choices: go deeper / different view / real example / connect to another topic / test my understanding / what if — each resolves to an authored clip **in another episode** (user decision 2026-12-14) or a private self-check; returns to the original anchor |
| K5 | Unexplored knowledge discovery | Explore (APP-05), Summary (APP-04), Home | Concepts adjacent to what was actually heard but not yet heard; gaps relative to saved items; open questions — all from the user's own intervals and saves, never random |

Order rationale: K0 unlocks everything; K1 is the most visible "memory" value and works with one episode; K2–K5 need the second episode.

## 4. Decisions needed before implementation

1. Approve transcribing **episode 1** (download ~400 MB video derivative or audio, local Whisper) — and whether to look for more CC-licensed Arabic episodes with differing viewpoints.
2. AI approach: **A + B now** (recommended: real, offline, no cost) or add **C** (backend + paid API).
3. Who reviews automatic transcripts/relations before they appear as verified.
4. Merge order: merge Noha's PR #1 into `main` first, then this branch on top (recommended), and how to coordinate with her ongoing work.
