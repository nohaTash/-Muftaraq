# Video Integration Sprint

The Hanouf archive is staged under `.muftaraq-private/hanouf/`. Its 25 files are byte-identical to the delivery. The copy of `public/knowledge/index.local.json` lives at `knowledge/index.local.json` inside that private directory. The original archive and extraction remain the provenance sources. Git ignores the staging directory, Vite denies direct access, and the production asset allowlist contains only the public index and approved public assets.

## Protected catalog and knowledge

The R2 review server reads the private package. Its existing loopback, origin, and stable-media-route checks apply to media and to the same-origin knowledge endpoint. Each projected video requires a cleared catalog record and a verified upload. Video transcript evidence additionally requires an exact-version entry in `knowledge-approved.json`. The listener keeps the public audio index when the protected endpoint is unavailable.

The private catalog excludes the identical Wikimedia catalog row and audio chapter and segment copies. The offline full-corpus projection produces 5 episodes, 444 passages, 760 concepts, and 32 relations. It keeps every public passage, all 147 public concept identities and existing memberships, and all 5 public relations with their original evidence. Three conflicting concept labels and two conflicting public relation records retain the public meaning. Four incoming video relations are excluded because some of their concept evidence cannot be preserved. The merge excludes regenerated audio-only relations and deduplicates the same pair and relation type. The three real videos currently contribute zero listener-facing records.

SHAY’s indexed cues match `transcript.corrected.json`. Its active index provenance is `ai-corrected-unreviewed`. Raw JSON, Markdown, SRT, and VTT remain private archival inputs. The player, map, and Assistant use the selected index representation. ALHANOUF’s Whisper Small repository label and Large V3 Turbo snapshot label remain an unresolved provenance discrepancy. No transcript, subtitle, embedding, or relation evidence was regenerated.

## Axis 14

| Authored option | Origin range | Destination start |
|---|---:|---:|
| `DD-FNJAN-TOXIC` | 4,355,000–4,931,000 ms | ALHANOUF at 1,222,400 ms |
| `DD-FNJAN-SAY-NO` | 4,355,000–4,931,000 ms | SHAY at 708,000 ms |
| `DD-ALHANOUF-SAY-NO` | 2,430,000–2,530,000 ms | SHAY at 11,000 ms |

The existing adapter derives `dive:4355000` for the two FNJAN options. The playback anchor belongs to the preceding timeline segment. A separate editorial association displays chapter 14, whose start remains 4,355,210 ms. Exact destination editions resolve from the delivered catalog. The ALHANOUF link remains a single Explore DeepDive. The 31 CSV rows remain semantic evidence references.

The legacy policy offers the user’s configured timer, defaults to Continue, supports explicit deferral, and plays divergently to the end of the destination. Automatic deferral is disabled. These are engine defaults. The real interactive fork requires an explicit version-scoped owner approval of that policy. The browser fixture uses short synthetic playback coordinates. Unit tests exercise the exact recovered origin and destination coordinates.

## Owner-operated activation

Perform the following only for videos whose intended audience and use have been approved. Keep the hosted Worker configuration and bucket access policy outside this local procedure.

1. In the staged `src/data/knowledge/catalog.local.json`, enter the approved license name and the documented source and license URLs. Update `rights` to `cleared` only after the corresponding approval. Retain the delivered content ID, version, timings, and accurate attribution. Use separate approval for showing the indexed transcript and evidence.
2. Have the bucket owner perform an authenticated **HEAD** for each exact `video/<contentId>.mp4` key, using the existing authorized tools. Check `Content-Length` against `VIDEOS-metadata.json`, `Content-Type` against `video/mp4`, and record the exact quoted `ETag`. HEAD establishes presence and response metadata.
3. Match the precise stored upload to the manifest SHA-256 using the owner’s byte-identification record. If the upload record cannot establish that link, separately authorize verification of the stored bytes before activating. For an authorized local source copy, use `Get-FileHash -Algorithm SHA256 -LiteralPath <file>` and `ffprobe -v error -select_streams v:0 -show_entries format=duration:stream=width,height -of json <file>`. Compare the container duration in integer milliseconds and the video dimensions against the delivered catalog. The ETag pins subsequent reads to the approved object. SHA-256 verification is a separate step.
4. Add `.muftaraq-private/hanouf/media-verified.json` as an array with one record per verified upload. Each record supplies `contentId`, `versionId`, derived `mediaId` (`MA-<contentId>`), `key`, quoted `httpEtag`, actual `sha256`, `bytes`, `durationMs`, `width`, and `height`. Use measurements and evidence from step 3. The server compares these values with the manifest, catalog, and its current HEAD. A changed object fails closed.
5. For each approved transcript edition, add `{ "contentId": "<contentId>", "versionId": "<versionId>" }` to the array in `.muftaraq-private/hanouf/knowledge-approved.json`. For real FNJAN interactive playback, add its exact content and version to `.muftaraq-private/hanouf/branch-approved.json` with `"policy": "legacy-divergent"` after accepting the defaults above. This file can remain absent while the DeepDive links are reviewed separately.
6. Restart the owner’s local R2 review server after the approvals are recorded. Verify stable media response headers, exact playback coordinates, both Axis 14 choices, independent deferred playback, and protected knowledge on that origin. Complete real-video playback acceptance separately from the synthetic checks.

## Verification commands

- `npm.cmd run typecheck`, `node node_modules/typescript/lib/tsc.js -p tsconfig.worker.json --noEmit`, `npm.cmd test`, and `npm.cmd run worker:test`.
- `npm.cmd run test:r2` runs the isolated S3 fixture on port 5177. `node scripts/run-browser-tests.mjs --video-fixture` uses the same isolated port for authorized synthetic video workflow and knowledge tests. The regular R2 review origin remains on 5176.
- `node scripts/run-browser-tests.mjs --workers=1 --retries=0` covers the normal listener and review audio workflows. Real-video cases require their respective authorized media.

The Windows workspace had the TypeScript 7.0.2 package and launcher but lacked `tsc.exe`. The matching 7.0.2 executable from the existing local audit installation was copied into ignored `node_modules`. No dependency versions changed.

The final checks passed the application and Worker typechecks, 97 application unit tests, 63 Worker unit tests, four local R2 tests, five Worker media browser tests, and seven authorized video browser cases. The production scan found 74 output files and a byte-identical public audio index. The full Playwright run recorded 96 passes, two real-video skips, and one tablet audio decision timeout. The same tablet case passed on its isolated rerun. The revised Free Listening case passed three focused repetitions and the full run.
