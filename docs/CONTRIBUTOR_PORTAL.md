# Contributor portal handoff

## Running the demo

Run npm run dev and use the same browser profile and origin for each role. Use fictional professional details only. Set ?lang=ar or ?lang=en to choose an initial language.

- /connect/join is a standalone landing page outside AppShell and StudioShell. Start the domestic simulation with its fixed read-only demo string or select the international simulation. No identity number, PIN, document, biometric or government service is used. The 60-second challenge exists only in component memory.
- /connect/me shows one contributor per browser profile. A new browser profile starts empty. Edit the professional file, permissions and availability here. Invitations are opt-in. Withdrawal clears disclosure permissions, removes listings and pauses invitations. Restoring the listing requires fresh invitation opt-in.
- /studio/WS-DEMO/connect lists eligible contributors. Search an approved hashtag or filter by field and topic. Choose an existing project in the profile dialog, optionally attach the current episode brief, then simulate an invitation. The snapshot contains the brief text only. The producer must review it before sharing. The contributor can respond under /connect/me. Check /studio/WS-DEMO/connect?tab=invitations for the answer. Only the personal dashboard can simulate a portal contributor's acceptance or rejection. Studio may cancel pending invitations. Legacy Studio profiles retain their previous workflow.

## Persistence and boundaries

The prototype simulates an authorized media organization using WS-DEMO. There is no login, access token, server authorization, encryption, cross-device sync or production isolation. Anyone with the same browser profile can access personal storage and open the dashboard. Use no real private data. Concurrent updates use browser storage events and last-write-wins behavior. Do not use this demo for actual identity or credential checks.

- src/features/contributors/repository.ts stores Owner in muftaraq:portal:WS-DEMO:owner:v1. A random portal-prefixed UUID remains stable across edits. Education is optional. The simulated identity outcome and professional qualifications are separate. No proof of verification is issued.
- discovery:v1 under the same prefix contains only the projected Profile. The :public suffix holds a separate public projection for public and anonymous modes. Anonymous disclosure uses generic names and labels from the topic catalog, experience, availability and explicitly opted-in hashtags. Free-form personal biography, actual title, name, location, and unapproved tags are excluded. Tags can identify people and require care. Media-only listings have no public copy.
- The :accepted suffix holds optional name and title fields by accepted invitation ID. They are excluded from searches and indexing. Revocation affects future views and cannot recall external copies.
- src/features/studio/connect/directory.ts reads and writes muftaraq:connect:v1:<workspace> with legacy profiles, shortlist IDs, invitations and guest/project ID pairs. Invitation status codes are 0 pending, 1 accepted, 2 declined and 3 cancelled. Only WS-DEMO joins the permitted discovery view. Portal profiles do not get copied into Studio directory storage or episode version snapshots.
- StudioProjectRepository and StudioMediaRepository use IndexedDB muftaraq v3 with studioProjects and studioMedia indexed by workspace, plus studioMediaFiles by asset ID. The existing listener stores are sessions, intervals, progress and balance. No schema migration is needed for this change. Episode drafts use studio:episode:<workspace>:<id>. muftaraq-studio-episodes v1 contains originals and versions with an episode index. See STUDIO_DEVELOPMENT.md for research and integration constraints.

## Upcoming JSON and tool contracts

parseContributor in repository.ts validates one future JSON contributor record. Map the input to the string fields in fields, an opaque portal-prefixed ID, years (0–90), integer expertise and topics from directory.areas and an availability index (0–2). Optional strings may be empty. Reject collisions before saving a batch. The adapter drops unknown fields and resets consent, visibility, activity and disclosure. Do not overwrite current profiles. No data import runs automatically. The final unified dataset schema and ID mapping are pending.

src/features/contributors/access.ts exposes search_contributors, get_permitted_contributor_profile, match_contributors_to_topic, check_availability and prepare_invitation. They operate on portal projections only. prepare_invitation returns guest and project IDs and sends nothing. Only indexable output is intended for future professional retrieval. It excludes names, raw free text, private records, invitation history and releases. Reapply consent at query time and invalidate any future index when permissions change. No embeddings or model calls are implemented.

Before production replace the local VerificationProvider simulation with a contracted server provider using authenticated, expiring, single-use transactions. Derive the caller and organization on the server. Enforce ownership, visibility and invitation-specific permissions there before returning any payload. Do not trust client audience or workspace identifiers. Move private storage off the client and establish deletion, retention and audit controls.

## Verification

Run npm run typecheck and npm run build. Focused tests are tests/unit/contributors.test.ts and tests/e2e/contributors.spec.ts. The Edge project desktop-1280 includes explicit 360px mobile viewport cases. Existing live research tests require opt-in quota use. No remote Git operation is needed.