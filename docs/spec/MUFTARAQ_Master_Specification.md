# MUFTARAQ | مُفترق
## Master UI/UX & Functional Specification — V1.0 Provisional

5 December 2026 · AI implementation handoff · Web prototype

This consolidated specification is based on the available approved planning decisions, not a verbatim recovery of every historical requirement. The original 313-item register is unavailable. Screen-level details are reconstructed where only summaries survive; unresolved details are explicitly TBD. No software, audio assets, or acceptance tests have been completed by this document. English is used for implementation precision, with Arabic product terminology retained.

# 01 — Product vision and objectives

MUFTARAQ transforms linear media into optional interactive knowledge paths, grounded in original sources. The same content can lead to different paths and persistent knowledge. The listener can remain uninterrupted, explore branches, return later, and retrieve knowledge. Studio enables creators and institutions to process, edit, publish, analyze and reinvest media archives. Do not present generated speech or claims as original content. Product success is a connected working prototype, not disconnected mockups.

# 02 — Users and personas

| ID | Persona | Goal |
|---|---|---|
| USR-001 | Sarah | New listener, onboarding and discovery |
| USR-002 | Omar | Busy listener, free playback and deferred exploration |
| USR-003 | Layan | Interactive learning, journeys and personal graph |
| USR-004 | Khalid | Independent creator, editing and publication |
| USR-005 | Reem | Institutional manager, governance and archive |
| USR-006 | Abdullah | Analyst, audience insights and opportunities |

All personas are fictional. One account can have multiple workspace memberships. Roles are not separate account types. Personal data is not available to producers.

# 03 — Business model

Free listener access renews daily; prototype allowance 30 minutes. Plus illustrative SAR 19.99/month with no fixed daily limit in demo; creator illustrative SAR 299/month; enterprise custom annual contract. These are demo parameters, not validated pricing. All Studio features within licensed capacity; sell capacity, not individual features. No audio ads in first release. Listening usage is actual wall-clock playing time including replay and branches, excluding pause, buffering, seeking, choice wait and Studio preview. AI usage separate. Reserve capacity for concurrent tasks, settle actual usage, release unused reservations; no automatic extra charges. Manual editing does not consume AI credits. Preserve library and progress subject to consent and rights when allowance expires. Payment, contracts and billing are simulated. Reset timezone, fair use, AI unit and retention policies TBD.

# 04 — Product features

| ID | Feature | Screens | Flows | Modules |
|---|---|---|---|---|
| F01 | Knowledge search | APP-05 | UF-07 | SM-03 |
| F02 | Free listening | APP-03 | UF-03 | SM-01 |
| F03 | Interactive listening | APP-03 | UF-04 | SM-02 |
| F04 | Knowledge discovery | APP-02;APP-05 | UF-07 | SM-03 |
| F05 | Deferred exploration | APP-03;APP-07 | UF-06 | SM-02;SM-07 |
| F06 | Voice interaction | APP-03;APP-06 | UF-09 | SM-04 |
| F07 | Personal journeys | APP-05;APP-06;APP-07 | UF-08 | SM-06 |
| F08 | Branching stories | APP-03;ST-02 | UF-16 | SM-02 |
| F09 | Knowledge assistant | APP-06 | UF-09 | SM-04 |
| F10 | Knowledge agent | APP-06 | UF-10 | SM-04 |
| F11 | Knowledge linking | APP-05;ST-02 | UF-07;UF-15 | SM-05 |
| F12 | Personal summary | APP-04 | UF-03;UF-04 | SM-07 |
| F13 | Personal library | APP-07 | UF-11 | SM-07 |
| F14 | Save ideas and quotes | APP-03;APP-07 | UF-11 | SM-07 |
| F15 | Knowledge retrieval | APP-05;APP-06;APP-07 | UF-07;UF-11 | SM-03;SM-07 |
| F16 | Personal graph | APP-07 | UF-12 | SM-05 |
| F17 | Episode ideas | ST-04 | UF-19 | SM-11 |
| F18 | Knowledge gaps | ST-04 | UF-19 | SM-11 |
| F19 | Engagement analytics | ST-03 | UF-18 | SM-10 |
| F20 | Repurposing | ST-02;ST-04;ST-05 | UF-20 | SM-12 |
| F21 | Audience interests | ST-03 | UF-18 | SM-10 |
| F22 | Archive revival | ST-05 | UF-22;UF-23 | SM-13 |
| F23 | Smart indexing | ST-02;ST-05 | UF-14;UF-15 | SM-09 |
| F24 | Archive reinvestment | ST-04;ST-05 | UF-24 | SM-13;SM-11 |

# 05 — Information architecture

App: Home, Explore, AI, My Knowledge, Profile are five persistent tabs. Content details, player and summary are contextual pages. Studio: Overview, Content, Analytics, Opportunities, Archive, Settings are six workspace sections. Authentication and onboarding shared. Use one application, shared repositories and global audio controller. Four graph scopes: public knowledge, personal, audience aggregate, institutional. Supporting surfaces may be pages, sheets, dialogs, drawers or tabs; do not create a separate engine for each.

# 06 — Functional requirements (consolidated baseline)

The following module-level requirements are recovered from available decisions. They are not a replacement for the original 313 rows. The feature traceability CSV is feature-level only. Original FR identifiers and exact mappings remain TBD.

| Module | Required behavior |
|---|---|
| SM-01 Media Player | One audio instance; real playback, seek, speed, progress, resume, actual intervals and quota |
| SM-02 Branching | Authored options/defaults/return anchors, deterministic resolution, deferred exploration, mode switching |
| SM-03 Search | Authorized local keyword retrieval, clips, concepts, sources, filters; simulated semantic search |
| SM-04 AI | Unified assistant/agent, context snapshot, citations, task plan, approval, validation, usage |
| SM-05 Graph | Evidence-backed concepts and relations, four isolated scopes, list alternative |
| SM-06 Journeys | Goal, duration, scope, stations, edit/reorder, validate, save, play |
| SM-07 Personal Knowledge | Save/deduplicate, notes, collections, summary from actual intervals, consent-controlled graph |
| SM-08 Recommendations | Authorized candidates, consent, meaningful reasons, generic fallback |
| SM-09 Processing | Import, stages, jobs, retry, validation, capacity, immutable original |
| SM-10 Analytics | Eligible events, aggregate metrics, filters, no preview or private data |
| SM-11 Opportunities | Evidence-backed gaps, trends, briefs, projects, impact |
| SM-12 Editor | Transcript, segments, concepts, relations, branch graph, versioned drafts |
| SM-13 Archive | Collections, historical dates, indexing, timeline, lineage and reinvestment |
| SM-14 Publishing | Review, approval, rights, immutable versions, schedule, index, withdraw |
| SM-15 Identity | Unified account, memberships, roles, access scope, invitations |
| SM-16 Rights & Privacy | Action-specific rights, consent, isolation, recheck on transitions |
| SM-17 Notifications | Scoped notifications, unread status, authorized deep links |
| SM-18 Export | Rights-aware sharing/export, no access grant via link |

# 07 — Non-functional requirements

Usability, responsiveness, localization, accessibility, performance, playback continuity, persistence, AI transparency, content integrity, privacy, security, rights management, scalability, maintainability, error recovery and user control. Targets: 360px mobile, 1024px Studio desktop, local navigation under 500ms after load, player UI response under 200ms. WCAG 2.2 AA target, not certified. No real credentials, payment or sensitive personal information in local demo. Production authentication, server-side authorization and synchronization are deferred.

# 08 — Business rules

Rights, privacy and security override integrity, permissions, institutional policy, commercial rules, preferences and AI suggestions. All applicable guards must pass. Original media immutable; published versions immutable; material changes invalidate approvals. Never publish without rights, validation and human approval (solo self-approval permitted). AI never makes final editorial decisions. Free listening never interrupts at forks. Timeout uses authored default, not AI. Deferred exploration independent of original path. No duplicate saved items; dismissed forks not automatically restored. Unchosen options are unexplored, not automatically deferred. Summary only actual listened intervals. No inference of mastery, attention or refusal from playback. Sharing does not grant rights. Rights withdrawal blocks playback, retrieval and AI reuse. Missing data is not zero. Preview excluded from audience metrics and personal quota. Use UTC timestamps and milliseconds; preserve historical date precision. Explicit consent controls history, personalization, graph, personal AI, aggregate analytics and optional notifications independently. Explicit saves remain available subject to rights. No cross-workspace leakage. No success notification before persistence or publication succeeds.

# 09 — User flows


## UF-01 — Authentication

Mandatory account; verify; optional interests; listening preference; independent consent; resume onboarding.

## UF-02 — Start listening

Discover via search/recommendations/categories/trending/resume/saves; details or quick play; select supported mode; preserve session on navigation.

## UF-03 — Free listening

Play original without pauses or prompts; defer actually crossed forks with consent; no defer on seek; summary actual coverage.

## UF-04 — Interactive listening

Pause at eligible fork; choose/continue/defer/timeout; resolve once; play authorized branch and return or divergent ending; summarize.

## UF-05 — Mode switch

Same session; free to interactive only future forks; interactive to free cancels pending fork and defers; finish current branch segment to safe anchor or explicit immediate return; preserve manual pause.

## UF-06 — Deferred exploration

Home/library/summary/details; choose independent option; preserve original decision; per-option progress; dismiss/restore; rights check.

## UF-07 — Knowledge search

One query field; keyword/question/entity/voice transcript; conditional overview/clips/concepts/content; filters; source links; transfer query to AI/journey.

## UF-08 — Journey

Topic and duration; goal/depth/scope; retrieve and sequence; preview; edit/reorder/replace; validate duration and rights; save/play; summarize actual.

## UF-09 — Assistant

Unified chat; current content/journey, authorized platform or permitted personal scope; snapshot context; citations; no auto send; save answer.

## UF-10 — Agent

Goal, plan, retrieval, analysis, execution, validation, review; estimate usage; explicit approval for changes or publication; save artifacts.

## UF-11 — Library

Eight item types; manual/consented automatic saves; classify, search, collect, retrieve, export with rights; preserve provenance.

## UF-12 — Personal graph

Consent-based evidence updates; concepts and relations; distinguish explored/suggested; list alternative; hide/export; no mastery claim.

## UF-13 — Studio onboarding

Unified account; workspace type/name; optional source/goals/team; trial/license; dashboard; invite bypass; isolation.

## UF-14 — Processing

Import audio/video/text/archive; duplicates; estimate/reserve; ingest, transcribe, diarize, segment, extract, index, link, suggest branches, validate, review; retry.

## UF-15 — Knowledge editing

Five tabs; edit transcript/segments/knowledge/index relations/quality; evidence and dependencies; draft/version/undo; review.

## UF-16 — Branch authoring

Library, graph, properties, timeline/player, validation; authorized clips; default and return anchors; no unintended loops; preview.

## UF-17 — Publishing

Preview, validate, review, approve, publish/schedule; visibility; immutable version; index; withdraw/restore rights check; audit.

## UF-18 — Analytics

Filter period/program/content/mode; retention, forks, interests, knowledge engagement; eligible aggregates; export/handoff.

## UF-19 — Opportunities

Gaps/emerging/ideas/repurpose/archive/planning; demand versus coverage; evidence/confidence; brief, project, reassess.

## UF-20 — Repurpose

Select authorized sources; goal, duration, scope; edit and reorder; lineage; preview, review, publish; measure impact.

## UF-21 — Team permissions

Invite; scoped roles; least privilege; suspend/transfer owner; audit; mock enforcement.

## UF-22 — Archive indexing

Bulk import; duplicates; metadata/rights; collections; processing and historical context.

## UF-23 — Historical exploration

Timeline with original dates and precision; compare periods; source context; distinguish old predictions from current facts.

## UF-24 — Archive investment

Evidence-backed opportunity; rediscover/repurpose/reproduce; brief, project, approval, lineage, separate impact metrics.

## UF-25 — Governance

Review task center; editorial/knowledge/rights/technical/brand/final responsibilities; sequential/parallel/mixed policy; comments, changes, approval, audit.


# 10 — Logical data model

Canonical names below supersede display aliases, pending full registry reconciliation. Use stable IDs, version references, source references, workspace ownership and referential integrity. Separate original, extracted, generated and personal knowledge. Separate media time, wall-clock time, coverage and decision history. Do not duplicate entities per screen.

- Identity: User, UserProfile, UserPreference, PrivacyConsent, Workspace, WorkspaceMembership, Role, Permission, RolePermission, AccessScope, Invitation.
- Media: Program, Content, ContentVersion, MediaAsset, VersionAsset, Speaker, ContentSpeaker, Transcript, TranscriptSegment, ContentSegment, Category, ContentCategory.
- Knowledge: Concept, ConceptRelation, ConceptEvidence, RelationEvidence, KnowledgeItem, SourceReference, SearchIndexEntry, EmbeddingReference.
- Branching: BranchGraph, BranchNode, BranchEdge, ForkPoint, ForkOption, ReturnAnchor.
- Listening: ListeningSession, PlaybackProgress, ListeningInterval, ModeChange, ForkDecision, DeferredFork, DeferredOptionProgress.
- Journey: Journey, JourneyVersion, JourneyStation, JourneyProgress.
- Personal: SavedItem, PersonalNote, Collection, CollectionItem, PersonalSummary, SummaryEvidence, PersonalConcept, PersonalConceptEvidence, PersonalRelation.
- AI: Conversation, Message, MessageCitation, AgentTask, AgentStep, AgentArtifact, AIExecution.
- Governance: ProcessingJob, ProcessingStage, ValidationIssue, EditorialPolicy, ReviewWorkflow, ReviewTask, ReviewComment, Approval, Publication, AuditEvent.
- Analytics: AnalyticsEvent, MetricAggregate, AudienceInterest, ContentOpportunity, OpportunityEvidence, ContentBrief, ProductionProject, ProductionTask, OpportunityOutcome.
- Archive: ArchiveCollection, ArchiveEntry, ArchiveCollectionItem, HistoricalContext, RightsGrant, RightsBinding, ContentLineage.
- Commercial: Plan, PlanVersion, Subscription, BillingAccount, EnterpriseContract, CapacityAllocation, UsageEvent, UsageReservation, DailyListeningBalance, Invoice, Payment, Refund.

Integrity: unique IDs; valid references; isolation; immutable originals and published versions; version-specific approvals; valid timing; deduplication; financial idempotency; lineage; rights; audit; missing not zero; consent; dependent deletion policy; consistent units; concurrent capacity reservation; rights recheck. Notification, export and recommendation entities need final reconciliation. Physical schema, retention, keys and concurrency policy remain TBD.

# 11 — Global layout and navigation

App shell: safe area, contextual header, scrollable main, global mini player, five tabs, safe area. Preserve scroll, filters and audio across navigation. Repeated active tab returns root or scrolls top. Mini player: cover, title, subtitle, play/pause, progress, mode, pending fork and expand; absent/playing/paused/buffering/wait/interrupted/quota/completed/unavailable. Studio shell: workspace switcher, sidebar, top bar, breadcrumbs, page header, main, context panel and overlays. App to Studio pauses personal playback and saves subject to consent; no auto resume; preview isolated. Workspace switch guards unsaved changes, clears previous data and stops preview. Back closes overlays before navigating. Direct links recheck permissions.

Authentication routes: /, /auth/welcome, /auth/login, /auth/register, /auth/verify-email, /auth/recovery. Mandatory account, no guest. Name 2–60 characters, email, password minimum 15 and support 64+, confirmation and unchecked terms. OTP demo: six digits, ten minutes, resend 60 seconds, five attempts per challenge, invalidate old code. Mock email and recovery; production salted password hashing and rate limits. Onboarding /onboarding/interests, /onboarding/listening, /onboarding/privacy. Optional interests: technology/AI, science, culture/arts, history, business, psychology, learning, society, media, philosophy, environment, literature. Free default; timer default 15s, options 5/10/15/30/60/off; voice off. Six independent optional consents off by default. Resume onboarding; no payment or autoplay. Language device-supported else Arabic; system theme; speed 1x. Studio onboarding /studio/onboarding: type/name required; profile, content/goals, team, invitation, trial/license and demo. Exact subroutes TBD.

# 12 — Muftaraq App screen specifications


## APP-01 — Home

**Purpose:** Discover and resume.

**Route:** `/app/home`. Entry via corresponding shell navigation or authorized contextual link; exit via back or shell navigation, preserving applicable state.

**Layout and components:** Header; balance; search; continue; deferred; recommendations; journeys; explore; trending; categories; recent; AI entry.

**Supporting surfaces:** Recommended/trending/recent/category pages; notifications; balance sheet; personalization; card menu.

**Behavior and interactions:** New users see generic recommendations, no fake history. Returning users prioritize resume and deferred. Quick play preferred supported mode; card opens details. Search transfers query; suggested AI question transfers draft only. Duration shortcuts 5/10/15/30/60 open journey builder. Show reason only if grounded.

**Data:** ContentVersion, PlaybackProgress, DeferredFork, DailyListeningBalance, UserPreference.

**Business rules and acceptance:** Resume restores session; no consent means generic recommendations; restricted content cannot play.

**UI states:** default, loading, empty/no results, error/retry, restricted, partial and offline as applicable; usage and unsaved guards where relevant.

**Responsive:** Mobile-first, 360px+, RTL/LTR, shared mini player when applicable.

**UI copy:** use centralized bilingual terminology in chapter 15; exact per-control copy and full component ID mapping TBD. AI behavior follows chapter 19 and relevant flow. Acceptance tests are planned, not executed.

## APP-02 — Content Details

**Purpose:** Understand content and choose action.

**Route:** `/app/content/:contentId`. Entry via corresponding shell navigation or authorized contextual link; exit via back or shell navigation, preserving applicable state.

**Layout and components:** Identity; metadata; capabilities; play; actions; overview/topics/related tabs; segments; branch preview; journey; AI; sources.

**Supporting surfaces:** About; segments; topics; branches; mode sheet; actions; source/history; save/share; journey builder.

**Behavior and interactions:** Eight content types: traditional, interactive, clip, journey, branching story, archive, repurposed, text. Capabilities independent. No autoplay. Resume previous path; replay new session. Segment playback bounded; branch preview no decision or defer. Spoilers off. Original description separate from personal summary. Show source dates and lineage.

**Data:** Content, ContentVersion, ContentSegment, ForkPoint, RightsGrant, SourceReference.

**Business rules and acceptance:** Rights per action; old versions preserved; sharing does not grant access; unavailable features hidden.

**UI states:** default, loading, empty/no results, error/retry, restricted, partial and offline as applicable; usage and unsaved guards where relevant.

**Responsive:** Mobile-first, 360px+, RTL/LTR, shared mini player when applicable.

**UI copy:** use centralized bilingual terminology in chapter 15; exact per-control copy and full component ID mapping TBD. AI behavior follows chapter 19 and relevant flow. Acceptance tests are planned, not executed.

## APP-03 — Player

**Purpose:** Play real audio and navigate authored paths.

**Route:** `/app/player`. Entry via corresponding shell navigation or authorized contextual link; exit via back or shell navigation, preserving applicable state.

**Layout and components:** Header; identity; mode; current segment; timeline; controls; speed; context; fork markers; decision panel; path; return; deferred; save; AI/voice; balance.

**Supporting surfaces:** Mini player; /app/player/path; deferred; fork sheet; mode/settings/speed; voice overlay; save; AI; return; balance; error.

**Behavior and interactions:** One global audio instance. Speed .5/.75/1/1.25/1.5/1.75/2; skip ±15s proposed. Free: no fork pauses or voice prompts; defer actually crossed eligible forks only. Interactive: pause, show 2–3 authored options with source/duration plus continue/defer; timer default 15s, 5/10/15/30/60/off. First valid decision wins per encounter; timeout authored default plus defer, not intentional. Branch & Return or Divergent Paths; safe return anchor. Mode switch preserves session and choices; manual pause remains. During branch switch to free finishes current segment then returns, immediate return optional. Voice off by default, user initiated; ambiguous commands do not execute. Text AI does not pause; voice may pause with consent. Save without pause. Quota counts actual playing time; stop at exhaustion. Checkpoint proposed every 5s and events subject consent.

**Data:** ListeningSession, ListeningInterval, PlaybackProgress, ForkDecision, DeferredFork, ModeChange, DailyListeningBalance.

**Business rules and acceptance:** No duplicate audio or decisions; no seek counted as listening; no fabricated return; rights recheck. Transport idle/loading/playing/paused/buffering/seeking/ended/error separate from session and pause reason.

**UI states:** default, loading, empty/no results, error/retry, restricted, partial and offline as applicable; usage and unsaved guards where relevant.

**Responsive:** Mobile-first, 360px+, RTL/LTR, shared mini player when applicable.

**UI copy:** use centralized bilingual terminology in chapter 15; exact per-control copy and full component ID mapping TBD. AI behavior follows chapter 19 and relevant flow. Acceptance tests are planned, not executed.

## APP-04 — Knowledge Summary

**Purpose:** Retain knowledge actually heard.

**Route:** `/app/summary/:sessionId`. Entry via corresponding shell navigation or authorized contextual link; exit via back or shell navigation, preserving applicable state.

**Layout and components:** Session identity; coverage; personal summary; concepts; actual path; saved ideas/quotes; deferred/unexplored; recommendations; actions.

**Supporting surfaces:** Expanded summary; path detail; source evidence; save/share/export.

**Behavior and interactions:** Use union of listened media intervals, not last position. Separate original coverage, branch coverage, actual wall-clock and path completion. Prepared segment summaries only where supported by listened evidence; partial coverage cannot imply full segment heard. Show partial/cumulative state and update after independent exploration without rewriting historical decisions. No forced navigation on end.

**Data:** PersonalSummary, SummaryEvidence, ListeningInterval, ForkDecision, SavedItem.

**Business rules and acceptance:** No unlistened content presented as learned; quotes exact with timestamp; privacy and rights apply to persistence/export. Detailed prior screen text unavailable; exact cumulative policy TBD.

**UI states:** default, loading, empty/no results, error/retry, restricted, partial and offline as applicable; usage and unsaved guards where relevant.

**Responsive:** Mobile-first, 360px+, RTL/LTR, shared mini player when applicable.

**UI copy:** use centralized bilingual terminology in chapter 15; exact per-control copy and full component ID mapping TBD. AI behavior follows chapter 19 and relevant flow. Acceptance tests are planned, not executed.

## APP-05 — Explore

**Purpose:** Search and build journeys.

**Route:** `/app/explore`. Entry via corresponding shell navigation or authorized contextual link; exit via back or shell navigation, preserving applicable state.

**Layout and components:** Search; conditional overview; clips; concepts; episodes; filters; general graph; journey entry.

**Supporting surfaces:** Topic/concept details; /app/explore/map; /app/explore/journeys/create; /app/journeys/:journeyId; source and duration sheets.

**Behavior and interactions:** Keyword local; semantic mock. Query title prioritizes episode. Filters duration ≤5/10/20, type/domain/program/speaker/language/date; relevance/recent/short/old. Voice transcript editable. Journey topic/time 5/10/15/30/60/custom; goal/depth/scope; preview stations, source/time, total/remaining; remove/add/replace/reorder/regenerate; no exceed without approval; no filler; transitions labeled.

**Data:** SearchIndexEntry, Concept, ConceptEvidence, Journey, JourneyStation.

**Business rules and acceptance:** Authorized sources only; insufficient evidence explicit; journey base duration separate from branch extra and wait.

**UI states:** default, loading, empty/no results, error/retry, restricted, partial and offline as applicable; usage and unsaved guards where relevant.

**Responsive:** Mobile-first, 360px+, RTL/LTR, shared mini player when applicable.

**UI copy:** use centralized bilingual terminology in chapter 15; exact per-control copy and full component ID mapping TBD. AI behavior follows chapter 19 and relevant flow. Acceptance tests are planned, not executed.

## APP-06 — Muftaraq AI

**Purpose:** Ask questions and delegate knowledge tasks.

**Route:** `/app/ai`. Entry via corresponding shell navigation or authorized contextual link; exit via back or shell navigation, preserving applicable state.

**Layout and components:** Assistant/agent tabs; scope; conversation; composer; citations; task plan/progress/review; usage.

**Supporting surfaces:** History; task setup; plan approval; source details; personal consent; save; quota.

**Behavior and interactions:** Context current content/journey or authorized platform or permitted personal; snapshot on submit. Text does not stop audio. Spoilers off. Agent goal→plan→retrieve→analyze→execute→validate→review. Estimate and request approval for changes, adoption, sharing or publishing. Mock provider context-aware, supports partial/failure/cancel.

**Data:** Conversation, Message, MessageCitation, AgentTask, AgentStep, AgentArtifact, AIExecution.

**Business rules and acceptance:** No invented sources; no auto send; separate AI credits; no personal data without consent.

**UI states:** default, loading, empty/no results, error/retry, restricted, partial and offline as applicable; usage and unsaved guards where relevant.

**Responsive:** Mobile-first, 360px+, RTL/LTR, shared mini player when applicable.

**UI copy:** use centralized bilingual terminology in chapter 15; exact per-control copy and full component ID mapping TBD. AI behavior follows chapter 19 and relevant flow. Acceptance tests are planned, not executed.

## APP-07 — My Knowledge

**Purpose:** Save, organize and retrieve personal knowledge.

**Route:** `/app/knowledge`. Entry via corresponding shell navigation or authorized contextual link; exit via back or shell navigation, preserving applicable state.

**Layout and components:** Library; eight item types; search/filter; collections; deferred; journeys; personal graph; history.

**Supporting surfaces:** /app/knowledge/deferred; /app/knowledge/map; item detail; collection; notes; evolution; export.

**Behavior and interactions:** Ideas, quotes, summaries, deferred, journeys, AI outputs, episodes/clips, notes. Deduplicate, multiple collections, editable classification. Deferred statuses deferred/in progress/partial/full/dismissed; per-option progress; restore manually; independent playback. Graph evidence and explored vs suggested; list alternative.

**Data:** SavedItem, PersonalNote, Collection, PersonalConcept, PersonalRelation, DeferredOptionProgress.

**Business rules and acceptance:** No producer access; explicit saves allowed without history consent; rights restrictions preserve permitted metadata only.

**UI states:** default, loading, empty/no results, error/retry, restricted, partial and offline as applicable; usage and unsaved guards where relevant.

**Responsive:** Mobile-first, 360px+, RTL/LTR, shared mini player when applicable.

**UI copy:** use centralized bilingual terminology in chapter 15; exact per-control copy and full component ID mapping TBD. AI behavior follows chapter 19 and relevant flow. Acceptance tests are planned, not executed.

## APP-08 — Profile

**Purpose:** Manage account and preferences.

**Route:** `/app/profile`. Entry via corresponding shell navigation or authorized contextual link; exit via back or shell navigation, preserving applicable state.

**Layout and components:** Profile; interests; listening; AI; privacy; notifications; language/theme; subscription; workspaces; help.

**Supporting surfaces:** /app/profile/subscription; plans; checkout; invoices; export/delete; logout.

**Behavior and interactions:** Apply preferences centrally; independent consent; show actual balance and simulated billing; workspace switch guards. Destructive account actions require explicit confirmation.

**Data:** UserProfile, UserPreference, PrivacyConsent, Subscription, Invoice.

**Business rules and acceptance:** No real payment; no automatic upgrade; retention/deletion policy TBD.

**UI states:** default, loading, empty/no results, error/retry, restricted, partial and offline as applicable; usage and unsaved guards where relevant.

**Responsive:** Mobile-first, 360px+, RTL/LTR, shared mini player when applicable.

**UI copy:** use centralized bilingual terminology in chapter 15; exact per-control copy and full component ID mapping TBD. AI behavior follows chapter 19 and relevant flow. Acceptance tests are planned, not executed.

# 13 — Muftaraq Studio screen specifications

## ST-01 — Overview

**Purpose:** Monitor workspace and act on tasks.

**Route:** `/studio/:workspaceId/overview`. Entry via corresponding shell navigation or authorized contextual link; exit via back or shell navigation, preserving applicable state.

**Layout and components:** KPI cards; period/program filters; processing jobs; activity; capacity; review task center; quick actions.

**Supporting surfaces:** KPI detail; job center; review task center; notifications; capacity.

**Behavior and interactions:** Show scoped aggregate metrics and data freshness; link to relevant module; retry jobs where authorized; review tasks assigned by policy.

**Data:** MetricAggregate, ProcessingJob, ReviewTask, CapacityAllocation.

**Business rules and acceptance:** No preview metrics or private listener data; missing data not zero.

**UI states:** default, loading, empty/no results, error/retry, restricted, partial and offline as applicable; usage and unsaved guards where relevant.

**Responsive:** Desktop-first 1024px+, collapsible sidebar, mobile read/basic actions; RTL/LTR.

**UI copy:** use centralized bilingual terminology in chapter 15; exact per-control copy and full component ID mapping TBD. AI behavior follows chapter 19 and relevant flow. Acceptance tests are planned, not executed.

## ST-02 — Content Management

**Purpose:** Import, edit, validate and publish.

**Route:** `/studio/:workspaceId/content`. Entry via corresponding shell navigation or authorized contextual link; exit via back or shell navigation, preserving applicable state.

**Layout and components:** Library/programs; import; metadata/rights; processing tracker; five editor tabs; branch graph; preview; review/publish; versions.

**Supporting surfaces:** /content/import; /content/:contentId; /content/:contentId/editor; /content/:contentId/branches; /content/:contentId/publish.

**Behavior and interactions:** Import audio/video/text/archive file/URL/RSS/bulk/manual; estimate/reserve; duplicates scoped. Stages ingest/STT/diarization/segment/extract/index/link/branch candidates/validate/review. Editor transcript/segments/knowledge/index relations/quality; persistent preview; exact vs paraphrase vs AI; dependencies stale after edits. Branch editor library/graph/properties/timeline/player/validation. Validate default, return, endings, no loops, source rights. Review blocker/warning/suggestion/pass; version-specific approvals; publish immediate/scheduled public/unlisted/internal; index failure not success.

**Data:** ContentVersion, MediaAsset, ProcessingJob, TranscriptSegment, BranchGraph, ReviewTask, Approval, Publication.

**Business rules and acceptance:** Original immutable; preview isolated; material edits invalidate approval; solo self-approval allowed; no rights bypass.

**UI states:** default, loading, empty/no results, error/retry, restricted, partial and offline as applicable; usage and unsaved guards where relevant.

**Responsive:** Desktop-first 1024px+, collapsible sidebar, mobile read/basic actions; RTL/LTR.

**UI copy:** use centralized bilingual terminology in chapter 15; exact per-control copy and full component ID mapping TBD. AI behavior follows chapter 19 and relevant flow. Acceptance tests are planned, not executed.

## ST-03 — Audience Analytics

**Purpose:** Understand aggregate engagement.

**Route:** `/studio/:workspaceId/analytics`. Entry via corresponding shell navigation or authorized contextual link; exit via back or shell navigation, preserving applicable state.

**Layout and components:** Overview; listening/retention; forks; interests; knowledge engagement; filters; charts; AI insights.

**Supporting surfaces:** Content/segment/fork details; comparison; audience map; export/handoff.

**Behavior and interactions:** Filter period/program/content/mode. Unique listeners, sessions, actual time, average, original vs path completion, retention, manual choices per eligible displays, deferred cohort. Separate timeout and manual; mixed sessions distinct. Audience map based on aggregate interest, not personal graph.

**Data:** AnalyticsEvent, MetricAggregate, AudienceInterest.

**Business rules and acceptance:** Consent and small-cohort policy; no private data; preview excluded; evidence-backed AI; cohort threshold TBD.

**UI states:** default, loading, empty/no results, error/retry, restricted, partial and offline as applicable; usage and unsaved guards where relevant.

**Responsive:** Desktop-first 1024px+, collapsible sidebar, mobile read/basic actions; RTL/LTR.

**UI copy:** use centralized bilingual terminology in chapter 15; exact per-control copy and full component ID mapping TBD. AI behavior follows chapter 19 and relevant flow. Acceptance tests are planned, not executed.

## ST-04 — Content Opportunities

**Purpose:** Convert evidence into production decisions.

**Route:** `/studio/:workspaceId/opportunities`. Entry via corresponding shell navigation or authorized contextual link; exit via back or shell navigation, preserving applicable state.

**Layout and components:** Gaps; emerging; ideas; repurpose; archive; planning; evidence; priority; brief; Kanban; impact.

**Supporting surfaces:** /opportunities/:opportunityId; /opportunities/planning; /opportunities/repurpose.

**Behavior and interactions:** Gap types missing/depth/unanswered/outdated/fragmented. Compare demand and coverage; new/reuse/hybrid. Proposed score 35% demand +30% inverse coverage +20% growth +15% fit. Show evidence/confidence; editable brief; assign project; reassess after publish. Repurpose clips/compilation/journeys/interactive/series/hybrid; source selection, duration, reorder, preview, review.

**Data:** ContentOpportunity, OpportunityEvidence, ContentBrief, ProductionProject, ContentLineage.

**Business rules and acceptance:** Incomplete index not proof of gap; no fabricated priority or speech; preserve source and rights.

**UI states:** default, loading, empty/no results, error/retry, restricted, partial and offline as applicable; usage and unsaved guards where relevant.

**Responsive:** Desktop-first 1024px+, collapsible sidebar, mobile read/basic actions; RTL/LTR.

**UI copy:** use centralized bilingual terminology in chapter 15; exact per-control copy and full component ID mapping TBD. AI behavior follows chapter 19 and relevant flow. Acceptance tests are planned, not executed.

## ST-05 — Media Archive

**Purpose:** Index and reinvest historical media.

**Route:** `/studio/:workspaceId/archive`. Entry via corresponding shell navigation or authorized contextual link; exit via back or shell navigation, preserving applicable state.

**Layout and components:** Library; explore; timeline; index; investment; collections; institutional graph; historical context.

**Supporting surfaces:** /archive/collections; /archive/timeline; /archive/map; /archive/investment; asset detail; bulk import; compare.

**Behavior and interactions:** Bulk import common pipeline; duplicates/metadata/rights; original date precision; historical comparison; no old predictions as current facts. Opportunities renewed interest/anniversary/past vs present/hidden/fragmented/gap/modernization; rediscover/repurpose/reproduce; handoff to shared opportunity/editor.

**Data:** ArchiveEntry, ArchiveCollection, HistoricalContext, ConceptEvidence, RightsBinding, ContentLineage.

**Business rules and acceptance:** Rights independent of opportunity score; immutable original; hypothetical ROI only.

**UI states:** default, loading, empty/no results, error/retry, restricted, partial and offline as applicable; usage and unsaved guards where relevant.

**Responsive:** Desktop-first 1024px+, collapsible sidebar, mobile read/basic actions; RTL/LTR.

**UI copy:** use centralized bilingual terminology in chapter 15; exact per-control copy and full component ID mapping TBD. AI behavior follows chapter 19 and relevant flow. Acceptance tests are planned, not executed.

## ST-06 — Settings & Governance

**Purpose:** Manage workspace, policies and capacity.

**Route:** `/studio/:workspaceId/settings`. Entry via corresponding shell navigation or authorized contextual link; exit via back or shell navigation, preserving applicable state.

**Layout and components:** Workspace/programs; team/roles/scopes; review policy; AI policy; rights/privacy; audit; integrations; license/capacity; billing/data.

**Supporting surfaces:** /settings/team; /settings/billing; /settings/governance; /settings/rights; invite; transfer; extra capacity; renew/delete.

**Behavior and interactions:** Roles proposed Owner/Admin/Editor/Producer/Analyst/Archivist/Viewer; scope workspace/program/collection/content. Review responsibilities editorial/knowledge/rights/technical/brand/final; sequential/parallel/mixed; reassign/escalate/comments; material edit invalidation. Estimate extra capacity, explicit approval; audit.

**Data:** WorkspaceMembership, RolePermission, EditorialPolicy, ReviewWorkflow, RightsGrant, CapacityAllocation, AuditEvent.

**Business rules and acceptance:** Least privilege; no AI final approval; no automatic charges; mock security not production.

**UI states:** default, loading, empty/no results, error/retry, restricted, partial and offline as applicable; usage and unsaved guards where relevant.

**Responsive:** Desktop-first 1024px+, collapsible sidebar, mobile read/basic actions; RTL/LTR.

**UI copy:** use centralized bilingual terminology in chapter 15; exact per-control copy and full component ID mapping TBD. AI behavior follows chapter 19 and relevant flow. Acceptance tests are planned, not executed.

# 14 — Shared components and templates

Use shared navigation, content/clip/program cards, playback controls, fork choices/timer/path, knowledge cards/source references/graph, journey builder/stations, chat composer/citations/agent progress, search/filters, tables/KPIs/jobs/review, transcript/segment/graph editors, permissions/rights/approval, usage/capacity/estimate, forms, overlays, feedback and preferences. Do not duplicate components per screen. Exact CMP registry reconciliation TBD.

16 templates: Content Details, Media Player, Library, Item Details, Knowledge Graph, Search Results, Journey Builder, AI Conversation, Content Editor, Analytics Dashboard, Opportunity Details, Processing Details, Review & Approval, Settings, Usage & Capacity, Billing.

16 states: Default, Loading, Empty, No Results, Error, Offline, Success, Permission Denied, Rights Restricted, Usage Limit, Processing, Partial Data, Unsaved Changes, Conflict, Under Review, Insufficient Evidence. Use distinct messages and recovery actions. Processing, review, publication and rights are independent states.

# 15 — Design system

Brand: MUFTARAQ / مُفترق. Knowledge-first, modern, minimal, exploratory, connected, immersive, professional, human-centered and trustworthy. Retain branching logo concept; original logo asset not supplied here. Brand gradient #5285FF → #8961F5 → #D85DB1, restrained use. Dark background #0B0D14, surface #131722, elevated #1C2130, border #303749, primary text #F4F5FA, secondary #A8B0C2. Light background #F7F8FC, surface #FFFFFF, elevated #EEF0F7, border #DCE0EA, primary #171A25, secondary #5F687A. Semantic success #22A875, warning #E5A43B, error #E05260, info #5285FF, AI #8961F5. Derive accessible variants; contrast untested. Never rely on color alone.

Arabic IBM Plex Sans Arabic; English Inter. Scale display 40/700, H1 32/700, H2 24/600, H3 20/600, H4 18/600, body large 16/400, body 14/400, small 13/400, caption 12/400, label 12–14/500. Spacing 4/8/12/16/20/24/32/40/48/64px. Radius 4/8/12/16/24/full. Lucide icons 16/20/24/32px, stroke 1.75–2px, touch target 44px. Breakpoints 360–599, 600–767, 768–1023, 1024–1439, 1440+. Grid 4/8/12 columns; gutters 16/20/24; margins 16/24/32. Studio sidebar 248/72, top bar 64, context panel 320–400px. App comfortable density, Studio compact. Central tokens for colors, type, spacing, radius, shadows, motion, breakpoints and z-index. Support system/light/dark and RTL/LTR. Directional icons mirror where meaningful; playback symbols do not arbitrarily mirror.

Graph: documented edges solid, suggested dashed; legend defines node size per scope. Public coverage/evidence, personal exploration, audience aggregate engagement, institutional coverage. Provide list alternative. Charts: line for trends, bar for comparisons, stacked bar for decisions, retention curve, timeline, directed graph, progress for capacity. No 3D decoration. WCAG targets: normal text 4.5:1, large 3:1, UI 3:1, keyboard/focus, screen reader labels, 200% text scaling, reduced motion, transcript when available/authorized, chart table alternative.

Terminology: Free Listening = الاستماع الحر; Interactive Listening = الاستماع التفاعلي; Knowledge Clip = مقطع معرفي; Knowledge Journey = رحلة معرفية; Knowledge Summary = ملخص معرفي; Knowledge Graph = خريطة معرفية; Fork Point = نقطة تفرع; Deferred Exploration = الاستكشاف المؤجل; AI Assistant = المساعد المعرفي; AI Agent = الوكيل المعرفي; My Knowledge = معرفتي; Knowledge Gap = فجوة معرفية; Content Opportunity = فرصة محتوى; Content Repurposing = إعادة توظيف المحتوى; Archive Reinvestment = إعادة استثمار الأرشيف; Smart Indexing = الفهرسة الذكية; Workspace = مساحة العمل; Editorial Review = المراجعة التحريرية; Capacity = السعة; Source Reference = مرجع المصدر. Central ar/en translation keys; no hardcoded copy.

# 16 — Interaction specifications

User control, continuity, non-interruption, immediate feedback, predictability, reversibility, progressive disclosure, context preservation, transparency and accessibility. Buttons support default/hover/focus/pressed/selected/disabled/loading/error as applicable. Save and theme/speed changes need no modal; undo removal when feasible. Confirm unsaved navigation, unpublish, sensitive permission changes, purchase, workspace/account deletion. Preserve inputs on failure. Toast only after success. Motion 120/200/300/400ms; reduced motion disables decorative movement. AI states idle/retrieving/analyzing/generating/validating/awaiting approval/completed/partial/failed/cancelled/usage limit; no invented percentage. Audio and branching behavior in APP-03 and UF-03–06 authoritative. No decorative-only controls, fabricated data, excessive gradients/glass, duplicated card layouts, fake AI or unapproved major features.

# 17 — Demo data specifications

Fictional seed targets: 3 programs, 6 episodes, 36 segments (base/branch split TBD), 12 forks, 30 concepts, 45 relations, 4 journeys, 8 archive assets, 8 opportunities, 2 workspaces, 6 personas, 4 collections. WS-001 Afaq Al-Maarifa creator; WS-002 Madar Media enterprise. Program Afaq: EP-001 How Does the Brain Learn? interactive; EP-002 Why Do We Forget? traditional. Tahawulat: EP-003 AI and Future of Work interactive; EP-004 City of Tomorrow divergent story. Media Memory: EP-005 How Media Changed archive; EP-006 Print to Digital repurposed.

EP-001 target 12 minutes: 0–2 introduction, 2–4 memory formation, 4–6 short/long memory, 6–8 attention, 8–10 forgetting/retrieval, 10–12 strategies. Forks at 2 (neuroplasticity/practice), 6 (sleep/forgetting), 10 (spaced repetition/active recall), authored return to same original anchor. All timing targets must be adjusted to actual authorized audio and transcripts. Short demo recording acceptable. No fake playback or quotes. No audio supplied in this package.

Concept domains: learning (learning, neuroplasticity, practice, attention, retrieval); memory (memory, forgetting, sleep, spaced repetition, long-term memory); AI (AI, ML, automation, language models, human intelligence); work (skills, productivity, jobs, lifelong learning, career transition); media (journalism, podcast, digital media, audience, content); knowledge management (indexing, archive, knowledge, exploration, repurposing). Each relation requires evidence. Journeys: learn to learn 10min, stronger memory 15min, future work with AI 20min, media history 15min. Stations reference shared clips.

Returning user seed: 8 ideas, 5 verified quotes, 3 summaries, 4 deferred forks, 2 journeys, 3 AI outputs, 6 saved episodes/clips, 4 notes. Collections learning/memory, AI, future media, revisit ideas. Archive fictional dates 1998 internet journalism, 2003 electronic media, 2007 audience behavior, 2012 social media, 2016 digital content, 2020 digital transformation, 2023 AI/content, 2026 media knowledge. Clearly fictional historical assets, not genuine recordings.

Analytics target 1,200 synthetic sessions: illustrative 744 free/456 interactive before mixed classification; mixed session distribution TBD. Compute from eligible events, not hardcoded cards. Opportunities: memory interest, practical learning gap, forgetting questions, fragmented AI, outdated digital media, media history interest, past/present comparison, hidden archive. Evidence required. Enterprise sample capacity 68/100 processing hours, 240/500 GB, 3200/5000 AI units, 8/15 members, 2/5 integrations; additional member records needed beyond six personas. All commercial data simulated.

Seed files separate from UI; validate references, timing, rights, consent and metric calculations. Load once into local database, persist edits; explicit confirmed Reset Demo Data. No actual seed JSON dataset supplied; this is its specification.

# 18 — Technical and prototype scope

React, TypeScript, Vite, Tailwind, React Router, Zustand, IndexedDB, LocalStorage (simple preferences only), HTML Audio API, React Flow, Recharts, Framer Motion, Lucide, Vitest, Playwright. One repo with app/studio/auth/onboarding, shared components/modules/services/stores/data/types/hooks/design-system/locales/routes/utils, public/audio/images/assets, tests/docs. Repository layer isolates persistence. AI service layer validates scope, rights, sources, capacity and output; replaceable mock provider. Functional: audio, branching, timer, local search, library, journey edit/play, graph, actual-interval summary, editing, review, local publication, event-based analytics. Simulated: AI generation/semantic/voice/agent/processing, external rights, auth/email/payment/integrations. Production: real security, cloud, sync, billing, large-scale processing. Mock authorization is not security.

Roadmap: 01 foundation 8%; 02 player 10%; 03 branching 12%; 04 personal knowledge 10%; 05 journeys/AI 10%; 06 Studio content 10%; 07 review/publish 10%; 08 analytics 9%; 09 archive/opportunities 8%; 10 governance/commercial 5%; 11 integration QA 6%; 12 demo 2%. Weights illustrative, not time estimates. P0 player/branch/defer/save/search/editor/review/publish; P1 summary/journeys/AI/maps/analytics/gaps/archive; P2 voice/integrations/advanced notifications/billing/governance. Priority does not remove approved scope.

# 19 — AI implementation instructions

Read the whole specification and decision log before coding. Treat approved decisions as constraints, not suggestions. Do not silently resolve conflicts or invent missing original FRs. Maintain traceability and decision log. Build incrementally; test each module before proceeding. Use one shared data source, reusable components and central tokens. Real audio and deterministic branching mandatory. Preserve progress, source/version, actual intervals and rights. Separate personal knowledge and aggregate analytics. Mock AI must use context and available evidence, not a fixed generic response; expose failure, partial, cancellation and capacity states. No fabricated citations, speakers, analytics or historical recordings. Studio preview excluded from listener usage. Publish only after validation/rights/approval; published content appears in authorized App. Preserve lineage. Implement Arabic/English, RTL/LTR, light/dark, responsive and accessible states. Every visible control has a purpose; no placeholder-only pages. Deliver source, validated seed, authorized audio, tests, setup instructions, coverage report, limitations, reset and demo guide. Report failed tests honestly. Do not claim production security or real AI where simulated.

Five demo scenarios: (1) Omar free listening → deferred → actual summary → independent exploration; (2) Layan interactive branch → return → save → summary → personal graph; (3) Sarah search → assistant → 10-minute journey → edit/play/save; (4) Khalid import → mock processing → edit → branch preview → approve/publish → App → analytics/opportunity; (5) Reem archive → timeline/graph → opportunity → derivative → review/publish with lineage. All scenarios require actual validation before claims of success.

# 20 — Acceptance criteria and traceability

Test unit, component, integration, end-to-end, visual and accessibility. All tests below NOT RUN. Feature-level traceability in accompanying CSV; original requirement mapping unavailable.


- AT-01: Global player continuity — NOT RUN.
- AT-02: Free mode no interruption — NOT RUN.
- AT-03: Branch playback — NOT RUN.
- AT-04: Timeout authored default — NOT RUN.
- AT-05: Race resolves once — NOT RUN.
- AT-06: Mode safe return — NOT RUN.
- AT-07: Deferred dedup/progress — NOT RUN.
- AT-08: Library persistence — NOT RUN.
- AT-09: Search source — NOT RUN.
- AT-10: Journey duration — NOT RUN.
- AT-11: Summary actual coverage — NOT RUN.
- AT-12: Graph evidence — NOT RUN.
- AT-13: Approval gate — NOT RUN.
- AT-14: Version immutability — NOT RUN.
- AT-15: Local rights enforcement — NOT RUN.
- AT-16: Publish appears in App — NOT RUN.
- AT-17: Timeout not manual — NOT RUN.
- AT-18: Preview excluded — NOT RUN.
- AT-19: Derivative lineage — NOT RUN.
- AT-20: Capacity reservation — NOT RUN.
- AT-21: Quota excludes pause — NOT RUN.
- AT-22: Privacy and workspace isolation — NOT RUN.
- AT-23: Persist reopen — NOT RUN.
- AT-24: RTL/LTR and themes — NOT RUN.
- AT-25: Mock transparency — NOT RUN.

Definition of done: 24 features represented, 14 main screens plus supporting surfaces, 25 flows, connected App/Studio, real audio and branching, persistent data, transparent mock AI, governance, design system, five demo scenarios, critical tests passed, setup/limitations documented, no blocking demo errors. This package does not satisfy implementation DoD. See Decision_Log.md for unresolved items.

