import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterClip, getBranchGraph, validateGraph } from '@/features/branching/branchingEngine'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { canPlayContent } from '@/types/media'
import { episodeDraft } from '../../editorial/cc-wmeg-02/episodeDraft'
import { projectReviewEpisode } from '../../editorial/cc-wmeg-02/projectReviewEpisode'

type Timed = { startMs: number; endMs: number }
type RawCue = Timed & {
  id: string
  text: string
  reviewStatus: string
  words: (Timed & { probability: number })[]
}

const transcript = JSON.parse(readFileSync(resolve('editorial/cc-wmeg-02/raw/transcript.raw.json'), 'utf8')) as {
  contentId: string
  sourceVersionId: string
  sourceSha256: string
  durationMs: number
  status: string
  cues: RawCue[]
}
const source = catalogRepository.getContent(episodeDraft.contentId)
if (!canPlayContent(source)) throw new Error('Expected the existing licensed audio asset')
const audio = source.audio
const preview = projectReviewEpisode(source, episodeDraft)
if (!preview) throw new Error('Expected a valid editorial preview')
const cues = new Map(transcript.cues.map((cue) => [cue.id, cue]))

function withinMedia(range: Timed) {
  return Number.isSafeInteger(range.startMs) && Number.isSafeInteger(range.endMs) &&
    range.startMs >= 0 && range.endMs >= range.startMs && range.endMs <= audio.durationMs
}

function evidenceOverlaps(range: Timed & { cueIds: readonly string[] }) {
  return range.cueIds.length > 0 && range.cueIds.every((id) => {
    const cue = cues.get(id)
    return Boolean(cue && cue.startMs < range.endMs && cue.endMs > range.startMs)
  })
}

describe('editorial review of the real Arabic recording', () => {
  it('binds the full automatic transcript to the licensed audio and source version', () => {
    const bytes = readFileSync(resolve('public', audio.url.slice(1)))
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(transcript.sourceSha256)
    expect(transcript.contentId).toBe(source.id)
    expect(transcript.sourceVersionId).toBe(source.versionId)
    expect(transcript.status).toBe('automatic-unreviewed')
    expect(Math.abs(transcript.durationMs - audio.durationMs)).toBeLessThan(100)
    expect(cues.size).toBe(transcript.cues.length)
    for (const [index, cue] of transcript.cues.entries()) {
      expect(withinMedia(cue)).toBe(true)
      expect(cue.startMs).toBeGreaterThanOrEqual(transcript.cues[index - 1]?.startMs ?? 0)
      expect(cue.reviewStatus).toBe('automatic-unreviewed')
      expect(cue.words.length).toBeGreaterThan(0)
      expect(cue.words.every((word) => withinMedia(word) && word.probability >= 0 && word.probability <= 1)).toBe(true)
    }
  })

  it('keeps semantic chapters ordered, contiguous and tied to the actual transcript', () => {
    for (const [index, segment] of episodeDraft.segments.entries()) {
      expect(segment.startMs).toBe(episodeDraft.segments[index - 1]?.endMs ?? 0)
      expect(segment.endMs).toBeGreaterThan(segment.startMs)
      expect(withinMedia(segment)).toBe(true)
      expect(segment.durationMs).toBe(segment.endMs - segment.startMs)
      expect(segment.versionId).toBe(preview.versionId)
      expect(evidenceOverlaps(segment.evidence)).toBe(true)
    }
    expect(episodeDraft.segments.at(-1)?.endMs).toBe(audio.durationMs)
  })

  it('connects each unreviewed knowledge candidate to an actual cue excerpt and source segment', () => {
    const segments = new Map(episodeDraft.segments.map((segment) => [segment.id, segment]))
    expect(episodeDraft.knowledge.length).toBeGreaterThan(0)
    for (const candidate of episodeDraft.knowledge) {
      const segment = segments.get(candidate.segmentId)
      expect(candidate).toMatchObject({
        contentId: source.id,
        sourceVersionId: source.versionId,
        segmentVersionId: preview.versionId,
        reviewStatus: 'candidate-unreviewed',
      })
      expect(segment).toBeDefined()
      expect(candidate.startMs).toBeGreaterThanOrEqual(segment!.startMs)
      expect(candidate.endMs).toBeLessThanOrEqual(segment!.endMs)
      expect(evidenceOverlaps(candidate)).toBe(true)
      expect(candidate.cueIds.some((id) => cues.get(id)?.text.includes(candidate.transcriptExcerpt)), candidate.id).toBe(true)
    }
  })

  it('keeps draft branches and candidate knowledge out of the published catalog', () => {
    expect(source.versionId).not.toBe(preview.versionId)
    // Published parts carry their own titles (user decision 2026-12-14); the draft's chapters must not leak in.
    expect(source.segments.map((segment) => segment.title.en)).not.toEqual(preview.segments.map((segment) => segment.title.en))
    expect(getBranchGraph(source)).toBeUndefined()
    expect(preview.title.en).toContain('Editorial review draft')
    expect(audio.license.name).toBe('CC BY-SA 4.0')
    expect(preview.audio).toBe(audio)
  })

  it('validates authored options, time ranges, exact source and return anchors', () => {
    const graph = getBranchGraph(preview)
    expect(graph).toBeDefined()
    expect(validateGraph(preview, graph!)).toEqual([])
    for (const fork of episodeDraft.forks) {
      expect(evidenceOverlaps(fork.evidence)).toBe(true)
      for (const option of fork.options) {
        expect(withinMedia(option)).toBe(true)
        expect(evidenceOverlaps(option)).toBe(true)
        const projected = graph!.forks.find(({ id }) => id === fork.id)?.options.find(({ id }) => id === option.id)
        expect(projected?.path.clips[0].media).toMatchObject({ id: audio.id, url: audio.url })
        expect(afterClip(graph, { forkId: fork.id, optionId: option.id, clipIndex: 0, returnAfterClip: false }))
          .toEqual({ kind: 'return', atMs: fork.atMs })
      }
    }
  })

  it('rejects another source version, unavailable source, and an invalid return', () => {
    expect(projectReviewEpisode({ ...source, versionId: 'different-source' }, episodeDraft)).toBeUndefined()
    expect(projectReviewEpisode({ ...source, playbackRestricted: true }, episodeDraft)).toBeUndefined()
    const fork = episodeDraft.forks[0]
    const invalid = { ...fork, options: [{ ...fork.options[0], returnAtMs: 0 }, ...fork.options.slice(1)] }
    expect(projectReviewEpisode(source, { ...episodeDraft, forks: [invalid] })).toBeUndefined()
  })
})
