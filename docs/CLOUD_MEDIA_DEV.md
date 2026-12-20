# Cloud media development

## Phase 03.3 local Worker and fixtures

Use a Cloudflare-supported Node.js release and the repository's pinned Wrangler dependency. Build the existing Vite frontend, generate the Worker's binding declarations, and start the local fixture.

```powershell
npm.cmd run build
npm.cmd run worker:typecheck
npm.cmd run worker:fixtures
npm.cmd run worker:dev
```

Open `http://127.0.0.1:8787/app/home` or navigate directly to `http://127.0.0.1:8787/app/content/CC-WMEG-02`. Wrangler serves the `dist` assets and supplies the SPA shell for frontend navigation. It sends `/media` and `/media/*` to the fixture Worker before SPA fallback.

The loopback-only development configuration binds `MEDIA_BUCKET` to the emulated `muftaraq-media-local-fixtures` bucket. The seed command runs Wrangler with `--local` for each write. It seeds a generated 256-byte sequence, the existing synthetic MP4, and the [authorized CC audio fixture](../public/audio/cc/ATTRIBUTION.md). The manifest also reserves an intentionally absent object for missing-object tests. Both the seed script and Wrangler use the ignored `.wrangler/state` directory by default.

```powershell
curl.exe -I http://127.0.0.1:8787/media/fixture-content/v1/bytes
curl.exe -i -H "Range: bytes=252-" http://127.0.0.1:8787/media/fixture-content/v1/bytes
curl.exe -i http://127.0.0.1:8787/media/fixture-content/v1/missing
```

`npm.cmd run dev` still starts ordinary Vite development. The existing `real-audio-review` and `local-media-review` modes use the same build and local development commands as before. All three builds use `dist`, so run a fresh normal build before starting the local Worker if the previous build used a review mode.

`wrangler.jsonc` is the team placeholder. It has no enabled hostname, hosted preview URLs, static assets, or storage binding. The team entry point denies all requests until `TEAM_MEDIA_ENABLED` is explicitly set to `true`. The local fixture entry point uses its own allowlist and emulated bucket on `127.0.0.1`. Wrangler's built-in Local Explorer and emulated storage endpoints are available on that loopback server. Seed only the approved fixtures.

## Phase 03.5 team review and local player review

The team catalog projects the existing approved audio for `CC-WMEG-01` and `CC-WMEG-02` onto same-origin `/media/<contentId>/<versionId>/<mediaId>` URLs. It retains authored identity, licensing, and timing metadata. The explicit [identity manifest](../src/data/knowledge/team-review-identities.json) lists the canonical identity and legacy path. The [Worker object mapping](../worker/team-review-objects.json) supplies the R2 key server-side. Both paths resolve to the same private representation. The review catalog rejects unmapped or unapproved media.

```powershell
npm.cmd run build:team-review
npm.cmd run build:local-player-review
npm.cmd run worker:player-review:fixtures
npm.cmd run worker:player-review:dev
```

`build:team-review` validates the projection and writes `dist-team-review`. It includes attribution and a private no-store asset policy. The mapped MP3s are omitted from the static asset directory. The local player build writes `.wrangler/player-review-dist` and adds synthetic audio and video scenarios for exercising Branching Engine V2. The player fixture command seeds two licensed audio copies, a deterministic generated WAV, and the existing synthetic MP4 into the distinct `.wrangler/player-review` local bucket state. The missing-video case reserves a route without seeding its object.

Open `http://127.0.0.1:8791/app/content/CC-WMEG-02` for licensed Free Listening or `http://127.0.0.1:8791/app/content/LOCAL-R2-ORIGIN` for the synthetic fork. The local server uses its own loopback origin, so its IndexedDB and preferences are isolated from ordinary Vite and the other modes. `npm.cmd run worker:test:player` builds and seeds the same app and starts Edge against it. Stop a manually started server on port `8791` before running the suite.

## Phase 03.6 local private R2 review

Run these commands from the VS Code PowerShell terminal. Open the ignored file in the editor and replace its placeholders with the R2 S3 endpoint, Access Key ID, and Secret Access Key for the existing bucket-scoped Object Read only token. The example uses Cloudflare's S3 endpoint format. Use the endpoint shown for the bucket if it has a jurisdiction. Enter values directly in the editor to keep them out of shell history. The same three server-side environment variables can also be set through a local secret store. An existing process variable takes precedence over its file value. [R2 S3 authentication and endpoints](https://developers.cloudflare.com/r2/api/tokens/)

```powershell
Set-Location 'C:\Users\PC\Downloads\muftaraq\muftaraq-unified-branching'
if (-not (Test-Path -LiteralPath .env.r2.local)) {
    Copy-Item -LiteralPath .env.r2.local.example -Destination .env.r2.local
}
git check-ignore -- .env.r2.local
code --reuse-window .env.r2.local
```

After saving the ignored file, start the dedicated review mode.

```powershell
npm.cmd run dev:r2
Start-Process 'http://127.0.0.1:5176/app/home'
```

Run `Start-Process` in a second terminal while Vite is running. Use the numeric loopback address in the URL. This mode uses its own IndexedDB origin. Vite signs server-side requests for the private `muftaraq-media-dev` bucket. The media handler accepts only the approved canonical routes and serves them from the same origin as the app. Startup probes the three exact `video/` keys with HEAD. It reports each result without printing credentials, authorization headers, or the private endpoint. A missing object or one that could not be verified at startup stays unavailable for that run. A replaced object requires a new verified upload record and a restart. [R2 S3 operation support](https://developers.cloudflare.com/r2/api/s3/api/)

| Expected key | Authored metadata lookup |
|---|---|
| `video/ALHANOUF-SITT-SHAKHSIYAT-SAMMA.mp4` | `ALHANOUF-SITT-SHAKHSIYAT-SAMMA` |
| `video/SHAY-KAYF-TAQUL-LA.mp4` | `SHAY-KAYF-TAQUL-LA` |
| `video/FNJAN-KAYF-TAFHAM-NAFSAK.mp4` | `FNJAN-KAYF-TAFHAM-NAFSAK` |

The recovered package lives under the ignored `.muftaraq-private/hanouf/` directory. Playback requires the approved catalog metadata, manifest match, verified upload record, and a successful HEAD on the exact key. Transcript evidence and the FNJAN interactive policy have separate version-scoped approvals. Follow the activation procedure before opening the verified content page on port 5176. [Video integration and activation](VIDEO_INTEGRATION_SPRINT.md#owner-operated-activation)

`npm.cmd run test:r2` uses a loopback S3-style fixture on port 5177 and plays a synthetic MP4 in Edge. It can run alongside the owner’s review server on port 5176. Real-video acceptance requires separate live checks.

## HTTP delivery

Each `/media/<contentId>/<versionId>/<mediaId>` path maps to one explicit object key and MIME type. Malformed paths, unknown identities, and missing objects return plain-text `404`. Unsupported methods return `405` with `Allow: GET, HEAD`. Storage failures before response delivery return plain-text `503` without internal details. The handler sets `Cache-Control: private, no-store, no-transform` and `Cross-Origin-Resource-Policy: same-origin`.

| Request | Result |
|---|---|
| `GET` | `200` with the full stream and the exact representation length. |
| `HEAD` | `200` with the same representation headers and an empty body. Range headers are ignored. |
| Bounded, open-ended, or suffix byte range | `206` with exact `Content-Length`, `Content-Range`, `Content-Type`, `Accept-Ranges: bytes`, and the quoted ETag. Ranges that extend beyond EOF are clamped. |
| Valid but unsatisfiable range | `416` with `Content-Range: bytes */<size>` and an empty body. |
| Malformed range, unsupported unit, or multiple ranges | Full `200` response. |
| `If-Range` with a strong matching ETag | Use the range. An unsupported or mismatched validator returns the full representation. |

The Worker reads object metadata for `HEAD` and supported ranged `GET` requests. This lets it resolve suffixes and EOF before converting offsets to numbers. An ETag-conditioned R2 read guards the ranged response against concurrent replacement. If the object changes between metadata and body reads, the handler serves the new representation in full. Delivery uses `FixedLengthStream` to preserve the wire length, backpressure, and upstream cancellation. It never reads a complete object into a buffer. A stream failure after response headers have been sent aborts the transfer.

## Phase 03.4.1 Access verification

The team Worker accepts media requests only on the configured HTTPS hostname. It verifies the signed `Cf-Access-Jwt-Assertion` before delegating any request to the media handler. The verifier uses the exact issuer and audience, requires `iss`, `aud`, `exp`, `iat`, `sub`, and `type`, and accepts only `RS256` application tokens with a key ID and nonempty identity subject. It also checks `nbf` when present. An expired token, unavailable key, or malformed assertion fails closed. Denials and unknown media use the same plain-text `404`. [Cloudflare application tokens](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/application-token/)

The Worker retrieves signing keys at `<ACCESS_ISSUER>/cdn-cgi/access/certs`. It derives that URL from the configured Cloudflare team origin and ignores key URLs in the token. `jose` caches keys per Worker isolate for up to five minutes, can refresh an unknown key after a five-second cooldown, and bounds a JWKS fetch attempt to three seconds. During rotation an unknown key can briefly be denied until a refresh succeeds. Cached keys can continue verifying valid tokens until their cache expires. The assertion, cookie, and claims stay out of application logs. [Cloudflare key validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/), [JWKS cache behavior](https://github.com/panva/jose/blob/main/docs/jwks/remote/functions/createRemoteJWKSet.md)

### Team Worker configuration contract

| Setting | Value to use after approval |
|---|---|
| `TEAM_HOSTNAME` | The single approved hostname in lower case, without a scheme, port, or path. |
| `ACCESS_ISSUER` | `https://<team-name>.cloudflareaccess.com` from the selected Zero Trust team, without a trailing slash. |
| `ACCESS_AUDIENCE` | The exact Application Audience tag from the Access app that protects the Worker. |
| JWKS URL | Derived from `ACCESS_ISSUER`; it has no separate override. |
| `TEAM_MEDIA_ENABLED` | Leave unset while verifying edge Access. Set to the string `true` only for the approved hostname and after validating Access and the private binding. |
| `MEDIA_BUCKET` | Bind the private `muftaraq-media-dev` bucket during the separately approved live verification. Verify each approved object against the exact Worker mapping before enabling media. |
| Wrangler hostname flags | Keep `preview_urls: false`. Enable `workers_dev` only for the selected, protected `workers.dev` hostname. With a custom hostname, leave `workers_dev: false`. |

The checked-in team config leaves hostnames, Access values, Static Assets and storage bindings unset. Cloudflare Access at the edge must cover the entire frontend origin, including HTML, JS, CSS, and direct media requests. Worker JWT verification applies to the media handler. Cloudflare's Static Assets router enforces edge Access and omits `ctx.access` from the script context. When attaching `dist-team-review`, use `single-page-application` fallback and configure Worker-first routing for `/media`, `/media/*`, `/audio/ingested/CC-WMEG-01.mp3`, and `/audio/cc/wikimedia-egypt-podcast-ep02.mp3`. These routes must reach the Worker before SPA fallback. [Workers Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/), [Worker-first asset routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/)

### Phase 03.4.2 manual dashboard checklist

These steps are for the next approved phase. The Phase 03.4.1 verification used generated keys and local fixtures.

1. **Confirm the account and operator permissions.** Select the account that owns `muftaraq-media-dev`. Confirm permissions to manage Workers, Zero Trust Access applications and identity providers, and R2 bucket settings. If using an existing custom hostname, confirm the operator's permissions for that zone. Testers only need permission to sign in to the Access app. [Cloudflare account roles](https://developers.cloudflare.com/fundamentals/manage-members/roles/)
2. **Enable Zero Trust and one-time PIN.** Open Zero Trust and complete the team and plan setup if needed. Under **Integrations → Identity providers**, add **One-time PIN** if it is absent. Enable this login method for the team preview application. [One-time PIN setup](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/)
3. **Choose one preview hostname.** Prefer a dedicated `workers.dev` hostname for the team Worker, which works without purchasing a domain. Keep the Worker on its closed placeholder until Access covers the hostname. If a suitable active Cloudflare domain is already available, a dedicated development subdomain is the alternative. [Workers development hostnames](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/), [Workers Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
4. **Create the Worker Access application and restrict the policy.** In **Workers & Pages → team Worker → Access**, select **Protect this Worker behind Access** and **All traffic**. In **Zero Trust → Access controls → Applications**, edit the resulting app. Configure one **Allow** policy with **Include → Emails** and the exact tester addresses. Remove any broader or bypass policy that could admit other users. Start with a four-hour app session if that covers the planned reviews, then verify expiration and reauthentication. [Worker Access setup](https://developers.cloudflare.com/workers/configuration/cloudflare-access/), [Access policy selectors](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/), [Access session duration](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/)
5. **Record the Worker-side settings.** In the Access app editor, copy **Additional settings → Application Audience (AUD) Tag**. Use the Zero Trust team's `cloudflareaccess.com` origin for `ACCESS_ISSUER`. Configure `ACCESS_AUDIENCE`, `ACCESS_ISSUER`, and `TEAM_HOSTNAME` in the authorized team deployment settings. Keep the local fixture config separate. [Find the Access audience](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/#get-your-aud-tag)
6. **Close alternate routes and verify bucket privacy.** Keep Workers previews and version URLs disabled. Remove unused Worker routes or protect them with an equivalent Access rule. Check for hostname or path policies that take precedence over the Worker policy. In R2, confirm that the bucket's `r2.dev` endpoint is disabled and that it has no public custom domains. [Workers previews](https://developers.cloudflare.com/workers/previews/), [Access policy precedence](https://developers.cloudflare.com/workers/configuration/cloudflare-access/#understand-access-hierarchy), [R2 public access settings](https://developers.cloudflare.com/r2/buckets/public-buckets/)
7. **Verify live protection before sharing the hostname.** Check that anonymous and unlisted sessions cannot fetch the closed placeholder. A listed tester should reach the Worker and receive its closed `404`. When attaching the approved frontend build, check the root, a deep link, a JS or CSS asset, both media URL forms, and any alternate hostname. Verify a fresh request after session expiry. Record the results without saving assertions or cookies. Keep `TEAM_MEDIA_ENABLED` unset throughout this stage.

### Deferred owner deployment checks

1. Use the fail-closed team entry point and `dist-team-review` only. Configure the single protected hostname and the Worker-first paths above. Verify the asset boundary for anonymous, unlisted, and allowed sessions before attaching the binding or enabling media.
2. Confirm private bucket settings, approved media identities and rights, exact object keys, MIME types, and sizes. An owner must explicitly approve any additional real assets and their metadata before adding them to the review projection.
3. Enable media after the edge and storage checks. On the approved HTTPS hostname, verify `HEAD`, bounded and suffix `GET` requests with `206`, `416` for an unsatisfiable range, plain-text `404` for unknown media, native playback and forward/backward seeking. Repeat with an expired or denied session and on alternate URLs. Confirm no shared cache returns a protected response. Include the real video larger than 1 GiB only after its approval and mapping.
4. If any protected response is available outside the approved boundary, disable `TEAM_MEDIA_ENABLED` and the affected hostname or route immediately. Use the closed placeholder for isolated diagnostics and verify denial again before restoring the protected service.

The Cloudflare One Free plan lists up to 50 users. Workers Free includes 100,000 requests per day with a 10 ms CPU allowance per invocation. Workers Paid starts at USD 5 per month. Standard R2 includes monthly allowances for storage and operations, with free egress. A small team preview can fit within these allowances, subject to account usage. Verify the account's plans and usage before enabling the hostname. [Cloudflare One plans](https://www.cloudflare.com/plans/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [R2 pricing](https://developers.cloudflare.com/r2/pricing/)

## Verification and disk space

```powershell
npm.cmd run worker:typecheck
npm.cmd run worker:test
npm.cmd run worker:test:browser
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

The Worker browser suite seeds its own ignored `.wrangler/media-test` state. It starts the local fixture Worker on `8787` and the team placeholder on `8788`, both on loopback. Stop a manually started server on either port before running the suite. The tests use native browser media requests and run separately from the app's player and Branching Engine tests.

Phase 03.3 verification passed Worker and app type checking, 35 Worker unit tests, five Worker HTTP and Edge tests, 87 app unit tests, and six existing foundation browser tests against the local Worker. Native audio and video both received HTTP `206` responses and sought forward and backward. Edge reported cancellation of an in-flight audio request during source switching. The Worker unit tests verified source cancellation, bounded reads under backpressure, and offsets beyond 4 GiB. The production rebuild matched all 74 files in the approved `dist` output.

Phase 03.4.1 passed 27 Access and team routing tests and all 35 Worker media unit tests. The Access tests use locally generated RSA signing keys and controlled JWKS responses. Denied requests made zero R2 calls even for an allowlisted test asset, while a verified test request reached the existing media handler. The five existing Worker HTTP and Edge tests and six foundation browser tests also passed. Deployed Access and assertion forwarding remain to be verified in Phase 03.4.2.

This workspace's `dist` and `node_modules/wrangler` use existing junctions to `E:`. Keep those backing directories in place. If workspace disk space is limited, use the same explicit persistence directory when seeding and serving the manual fixture Worker.

```powershell
npm.cmd run worker:fixtures -- E:/muftaraq-local-media-state
npm.cmd run worker:dev -- --persist-to E:/muftaraq-local-media-state
```

Local verification covers synthetic bytes and video plus the authorized audio recording. Deployed R2 behavior, Access, live video, and transfer of a real MP4 over 1 GiB remain external acceptance checks. The streaming unit test uses a logical multi-gigabyte object and consumes only a small chunk.

## Rollback

To roll back Phase 03.4.1, restore the team entry point to the always-404 Phase 03.3 placeholder before removing the Access verifier and its dependency. Retain the local fixture entry point and bindings. For a further rollback to Phase 03.2, stop the local process, restore its original fixture entry point, and remove only the Phase 03.3 local binding and test commands. Retain the approved foundation files, junctions, and any fixture state needed for later verification.

## Open baseline issue for the final audit

At `9c879d6d5a314eb94dd7953c243ce6ac1c59340f`, app type checking, all 87 unit tests, and the production build passed. The complete serial Playwright run with one worker and zero retries recorded 89 passes, 1 failure, and 2 skips. Both skipped tests require the original local review MP4, which was absent.

The existing desktop Free Listening case failed at [the skipped-window assertion](../tests/e2e/player.spec.ts#L56). The original failure artifact did not capture the raw interval rows. In five later isolated repetitions with tracing, three passed, one failed at the same assertion, and one stopped earlier at the initial playback position assertion on line 34. In the repeated seek failure, the slider displayed 4,000 ms before the click and the test checked 5,000–18,000 ms. The stored pre-seek interval ended at 5,129 ms and the next interval began at 20,129 ms, leaving a 15,000 ms gap. This supports a timing mismatch in the test's sampled boundary for that repetition. The project owner's manual playback verification did not show an incorrect duration. The issue remains open for the final audit.
