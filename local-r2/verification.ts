import type { IngestedMeta } from '../src/data/knowledge/ingestedCatalog'
import type { VideoManifest } from './delivery.ts'
import type { R2VideoMetadata } from './s3.ts'

/** Measurements from the exact approved upload, supplied by the owner. */
export interface VerifiedVideoUpload {
  contentId: string
  versionId: string
  mediaId: string
  key: string
  httpEtag: string
  sha256: string
  bytes: number
  durationMs: number
  width: number
  height: number
}

export interface VideoVerification {
  manifest: ReadonlyMap<string, VideoManifest>
  uploads: ReadonlyMap<string, VerifiedVideoUpload>
  branchingApproved?: ReadonlyMap<string, string>
}

export function verifyVideoObject(entry: IngestedMeta, key: string, object: R2VideoMetadata,
  expected?: VideoManifest, upload?: VerifiedVideoUpload) {
  const video = entry.audio.video
  if (!expected || expected.contentId !== entry.contentId || expected.file !== key || expected.bytes !== object.size ||
      expected.durationMs !== entry.audio.durationMs || object.contentType !== 'video/mp4' ||
      !/^"[a-z0-9-]+"$/i.test(object.httpEtag) || object.etag !== object.httpEtag.slice(1, -1)) return 'object differs from the media manifest'
  if (!upload || !video || upload.contentId !== entry.contentId || upload.versionId !== entry.versionId ||
      upload.mediaId !== `MA-${entry.contentId}` || upload.key !== key || upload.httpEtag !== object.httpEtag ||
      upload.sha256 !== expected.sha256 || upload.bytes !== expected.bytes || upload.durationMs !== expected.durationMs ||
      upload.width !== video.width || upload.height !== video.height) return 'object present, verified upload record pending'
}
