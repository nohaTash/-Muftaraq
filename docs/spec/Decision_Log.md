# Decision log — V1.0 Provisional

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
