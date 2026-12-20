import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import type { AuthoredCatalog } from '../src/data/knowledge/ingestedCatalog'
import type { KnowledgeIndex } from '../src/types/knowledge'
import { loadAuthoredCatalog, videoObjects } from './catalog.ts'
import { validateIndex } from './knowledge.ts'
import type { VerifiedVideoUpload } from './verification.ts'

export const privateDirectory = '.muftaraq-private'

export interface VideoManifest {
  file: string
  contentId: string
  bytes: number
  durationMs: number
  sha256: string
  transcribedAudioSha256: string
}

interface Transcript {
  contentId: string
  sourceVersionId: string
  sourceSha256: string
  durationMs: number
  status: string
  cues: { id: string; startMs: number; endMs: number; text: string; reviewStatus: string }[]
}

export interface VideoDelivery {
  catalog: AuthoredCatalog
  manifest: Map<string, VideoManifest>
  index: KnowledgeIndex
  knowledgeApproved: Map<string, string>
  uploads: Map<string, VerifiedVideoUpload>
  branchingApproved: Map<string, string>
}

async function json<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, 'utf8'))
}

async function optionalRows<T>(path: string) {
  try {
    return await json<T[]>(path)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    return []
  }
}

export async function loadVideoDelivery(root: string): Promise<VideoDelivery | undefined> {
  const dir = join(root, privateDirectory, 'hanouf')
  let manifestRows: VideoManifest[]
  try {
    manifestRows = await json(join(dir, 'VIDEOS-metadata.json'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return
    throw error
  }
  const [catalog, index, audio] = await Promise.all([
    loadAuthoredCatalog(dir), json<KnowledgeIndex>(join(dir, 'knowledge/index.local.json')),
    loadPublicCatalog(root),
  ])
  const manifest = new Map(manifestRows.map((entry) => [entry.contentId, entry]))
  if (manifest.size !== manifestRows.length || manifest.size !== videoObjects.size) throw new Error('Invalid video manifest identities')
  const entries = catalog.entries.filter((entry) => {
    if (videoObjects.has(entry.contentId)) return true
    if (!isDeepStrictEqual(audio.find((item) => item.contentId === entry.contentId), entry)) throw new Error('Conflicting public catalog entry')
    return false
  })
  if (entries.length !== videoObjects.size || new Set(entries.map((entry) => entry.contentId)).size !== entries.length) {
    throw new Error('Missing or duplicate video catalog entries')
  }
  validateIndex(index, entries)
  const sections: AuthoredCatalog['sections'] = {}
  const chapters: AuthoredCatalog['chapters'] = {}
  for (const entry of entries) {
    const { contentId, versionId, audio, deeper } = entry
    const expected = manifest.get(contentId)
    const episode = index.episodes.find((row) => row.contentId === contentId)
    if (!expected || expected.file !== videoObjects.get(contentId) || expected.durationMs !== audio.durationMs ||
        !Number.isSafeInteger(expected.bytes) || expected.bytes <= 0 || !/^[a-f0-9]{64}$/.test(expected.sha256) ||
        episode?.versionId !== versionId || !audio.video || !Number.isSafeInteger(audio.video.width) || audio.video.width <= 0 ||
        !Number.isSafeInteger(audio.video.height) || audio.video.height <= 0 ||
        audio.url !== `/video/ingested/${contentId}.mp4`) throw new Error('Incompatible video manifest or catalog')
    const spans = catalog.sections[contentId]
    if (!spans?.length || new Set(spans.map((section) => section.id)).size !== spans.length) throw new Error('Missing or duplicate video sections')
    for (const [i, span] of spans.entries()) {
      const title = catalog.chapters[span.id]?.title
      if (!span.id.startsWith(`${contentId}-`) || span.startMs !== (spans[i - 1]?.endMs ?? 0) ||
          !Number.isSafeInteger(span.endMs) || span.endMs <= span.startMs || span.endMs > audio.durationMs ||
          !title?.ar?.trim() || !title?.en?.trim()) throw new Error('Invalid video section or chapter')
      chapters[span.id] = { title }
    }
    sections[contentId] = spans
    for (const dive of deeper ?? []) {
      const target = entries.find((item) => item.contentId === dive.targetContentId)
      if (!target || !Number.isSafeInteger(dive.startMs) || !Number.isSafeInteger(dive.endMs) || !Number.isSafeInteger(dive.targetStartMs) ||
          dive.startMs < 0 || dive.endMs <= dive.startMs || dive.endMs > audio.durationMs ||
          dive.targetStartMs < 0 || dive.targetStartMs >= target.audio.durationMs) throw new Error('Invalid authored DeepDive bounds')
      dive.targetVersionId = target.versionId
      // The recovered Axis 14 prompt leads its chapter by 210 ms. Retain both coordinates.
      if (versionId === 'FNJAN-KAYF-TAFHAM-NAFSAK-v1' && dive.startMs === 4355000 && dive.endMs === 4931000 &&
          ['DD-FNJAN-TOXIC', 'DD-FNJAN-SAY-NO'].includes(dive.id) &&
          spans.some((span) => span.id === `${contentId}-T4355` && span.startMs === 4355210)) {
        dive.contextSegmentId = `${contentId}-T4355`
      }
    }
    // SHAY's delivered index uses the unreviewed AI correction. Raw subtitle files stay archival.
    const corrected = contentId === 'SHAY-KAYF-TAQUL-LA'
    const transcript = await json<Transcript>(join(dir, 'knowledge', 'episodes', contentId,
      corrected ? 'transcript.corrected.json' : 'transcript.raw.json'))
    const cues = new Map(transcript.cues.map((cue) => [cue.id, cue]))
    if (transcript.contentId !== contentId || transcript.sourceVersionId !== versionId ||
        transcript.durationMs !== audio.durationMs || !/^[a-f0-9]{64}$/.test(expected.transcribedAudioSha256) ||
        transcript.sourceSha256 !== expected.transcribedAudioSha256 || transcript.status !== episode.transcriptStatus ||
        cues.size !== transcript.cues.length) throw new Error('Invalid video transcript provenance')
    for (const passage of index.passages.filter((p) => p.contentId === contentId)) {
      for (const cue of passage.cues) {
        const source = cues.get(cue.id)
        if (!source || source.text !== cue.text || source.startMs !== cue.startMs || source.endMs !== cue.endMs ||
            (corrected && source.reviewStatus !== 'ai-corrected-unreviewed')) throw new Error('Indexed cue differs from its transcript')
      }
    }
    if (corrected) episode.transcriptStatus = 'ai-corrected-unreviewed'
  }

  const [approvals, records, policies] = await Promise.all([
    optionalRows<{ contentId: string; versionId: string }>(join(dir, 'knowledge-approved.json')),
    optionalRows<VerifiedVideoUpload>(join(dir, 'media-verified.json')),
    optionalRows<{ contentId: string; versionId: string; policy: 'legacy-divergent' }>(join(dir, 'branch-approved.json')),
  ])
  const knowledgeApproved = new Map(approvals.map((entry) => [entry.contentId, entry.versionId]))
  if (knowledgeApproved.size !== approvals.length || approvals.some((approval) => !entries.some((entry) =>
    entry.contentId === approval.contentId && entry.versionId === approval.versionId))) throw new Error('Invalid knowledge approval identities')
  const uploads = new Map(records.map((record) => [record.contentId, record]))
  if (uploads.size !== records.length || records.some((record) => !manifest.has(record.contentId))) throw new Error('Invalid verified upload identities')
  const branchingApproved = new Map(policies.map((item) => [item.contentId, item.versionId]))
  if (branchingApproved.size !== policies.length || policies.some((policy) => policy.policy !== 'legacy-divergent' || !entries.some((entry) =>
    entry.contentId === policy.contentId && entry.versionId === policy.versionId))) throw new Error('Invalid video branching approval')
  return { catalog: { entries, sections, chapters }, manifest, index, knowledgeApproved, uploads, branchingApproved }
}

async function loadPublicCatalog(root: string) {
  return json<AuthoredCatalog['entries']>(join(root, 'src/data/knowledge/catalog.json'))
}
