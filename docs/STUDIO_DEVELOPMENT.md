# MUFTARAQ Studio handoff

## Local review

Use Node 22.12+ with `node:util.parseEnv` and the committed npm lockfile. Run `npm ci` on a fresh checkout, then `npm run dev`. Keep the same origin and browser profile to retain local records. The development server normally uses http://127.0.0.1:5173.

Open `/studio/WS-DEMO/overview` for the fictional workspace. Project seeding is optional. The Intelligence Hub, fictional guests and episode catalog use separate demo data. The 21-work OpenAlex snapshot under `src/features/studio/episode/` contains real literature metadata for the offline graph. It is bundled intentionally. Review metadata and abstract redistribution terms before publishing the demo externally.

Under `/studio/:workspaceId/` the main destinations are:

- `overview` for dashboard and project shortcuts.
- `analytics`, `analytics?tab=gaps`, `opportunities` and `archive` for the Intelligence Hub.
- `connect`, `connect?tab=shortlist` and `connect?tab=invitations` for guest discovery and simulated invitations.
- `content` for the library, `content?new=1` for creation, `production?episode=<id>` for preparation and the expandable board, and `research?topic=new` for a research inbox. The legacy `branches` route opens the editor. Settings remains a scaffold.

## Storage and integration

- `src/services/db/database.ts` opens IndexedDB `muftaraq` at version 3. Preserve listener stores `sessions`, `intervals`, `progress` and `balance`. Studio adds `studioProjects` and `studioMedia` keyed by id with byWorkspace indexes, and `studioMediaFiles` keyed by asset id. Keep atomic metadata/blob writes and workspace checks in StudioProjectRepository and StudioMediaRepository.
- The locally observed teammate branch uses version 2 with `branchCheckpoints` and `deferred`. Before integration, agree on a schema version above all deployed versions. Create every missing store and index without removing existing ones. Test fresh installs and upgrades from both branches including existing version 3 databases. Reusing version 3 alone will not trigger an upgrade there. Check listener playback, branching, progress and media after migration.
- `muftaraq-studio-episodes` version 1 holds preserved originals and append-only local versions indexed by episode. Local storage holds drafts and the research inbox under `studio:episode:`, contributor profiles, links and invitations under `muftaraq:connect:v1:`, and the WS-DEMO intelligence snapshot. Preserve workspace IDs and record IDs when importing data. Validate relationships before importing. No shared dataset importer is included.
- Browser storage is local, quota-limited and unauthenticated. Workspace scoping is not access control. Use fictional profiles only. Verification, invitations and publication are local simulations. No live listener delivery is performed.

## Research and shared configuration

Keep the React and Tailwind plugins and the research plugin in `vite.config.ts`. Retain the teammate's editorial review host and port 5174 when integrating with their Vite configuration. Verify both modes and keep the research service loopback-only. Review shared route and locale changes alongside the listener team's edits.

Live requests use POST /api/research in the development server. A local ignored .env may supply OPENALEX_API_KEY and TAVILY_API_KEY. Never prefix these with VITE_, distribute the file or log upstream URLs. Obtain separate credentials via an approved private channel and restart the development server after setup. Tavily requires available plan quota. Avoid sending confidential queries. The cache and request limits are process-local. A static production build does not supply this endpoint. A separately secured server is required for live production use.

ResearchProvider, EvidenceRetriever and BriefAssistant in `episode/types.ts` are interface definitions for future adapters. No generative model, identity service or institutional permissions are included. Require authorization and consent before any contributor retrieval, indexing or disclosure.

## Checks

Run `npm run typecheck`, `npm run build` and focused Vitest tests for Studio repositories, Connect, episodes, intelligence and routing. The Playwright configuration expects Microsoft Edge. Run `npm run test:e2e -- studio- episode-research --project=desktop-1280` and the Studio navigation test in foundation.spec.ts on both viewport projects. Set RUN_LIVE_RESEARCH=1 only when intentionally testing both upstream services with available quota.