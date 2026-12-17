import { assistantDraftTarget, formatPublicationDate, getDraftContent, relatedContent, segmentCoverage } from '@/features/content-details/detailsData'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { listeningRepository } from '@/services/repositories/listeningRepository'
import { canPlayContent } from '@/types/media'
import type { ListeningInterval } from '@/types/listening'

const episode = catalogRepository.getContent('CC-WMEG-02')!

describe('Content Details data', () => {
  it('labels catalog relationships and excludes the current item', () => {
    const programEpisode = catalogRepository.getContent('EP-001')!
    expect(relatedContent(programEpisode).map(({ content, reason }) => [content.id, reason])).toEqual([['EP-002', 'program']])
    expect(relatedContent(episode).map(({ content, reason }) => [content.id, reason])).toEqual([['CC-WMEG-01', 'program'], ['EP-005', 'category'], ['EP-006', 'category']]) // CC-WMEG-01 ingested via scripts/knowledge
    expect(relatedContent(episode, [{ contentId: 'EP-001', reason: 'knowledge' }]).find(({ content }) => content.id === 'EP-001')).toMatchObject({ content: { id: 'EP-001' }, reason: 'knowledge' })
  })

  it('uses the original precision of verified dates and omits missing or invalid metadata', () => {
    expect(formatPublicationDate('1998', 'en')).toBe('1998')
    expect(formatPublicationDate('1998-03', 'en')).toBe('Mar 1998')
    expect(formatPublicationDate('1998-03-10', 'en')).toBe('Mar 10, 1998')
    expect(formatPublicationDate('1998-02-31', 'en')).toBeUndefined()
    expect(formatPublicationDate(episode.originalPublishedAt, 'en')).toBeUndefined()
  })

  it('only credits the union of heard ranges inside the segment', () => {
    const segment = episode.segments[0]
    const interval = (startMs: number, endMs: number, contentId = episode.id): ListeningInterval => ({
      contentId, sessionId: 'session', startMs, endMs, wallMs: 500, recordedAt: '2026-12-13T09:00:00Z',
    })
    const heard = [interval(1000, 2000), interval(1500, 2500), interval(299_800, 300_500), interval(10_000, 15_000, 'EP-001')]
    expect(segmentCoverage(segment, heard)).toBe(1700)
  })

  it('keeps the assistant draft tied to a known, current content version', () => {
    const target = assistantDraftTarget(episode, 'ما السياق؟')
    expect(target.pathname).toBe('/app/ai')
    expect(Object.fromEntries(new URLSearchParams(target.search))).toEqual({ draft: 'ما السياق؟', content: episode.id, version: episode.versionId })
    expect(getDraftContent(episode.id, episode.versionId)).toBe(episode)
    expect(getDraftContent(episode.id, 'previous')).toBeUndefined()
    expect(getDraftContent('unknown', episode.versionId)).toBeUndefined()
  })

  it('treats missing and restricted audio separately from a playable record', () => {
    expect(canPlayContent(episode)).toBe(true)
    expect(canPlayContent({ ...episode, playbackRestricted: true })).toBe(false)
    expect(canPlayContent(catalogRepository.getContent('EP-001'))).toBe(false)
  })

  it('does not reuse a stored checkpoint for a different immutable version', async () => {
    const position = { contentId: 'version-test', sessionId: 'old-session', positionMs: 50_000, durationMs: 60_000, completed: false, updatedAt: '2026-12-13T09:00:00Z' }
    await listeningRepository.saveSession({ id: position.sessionId, contentId: position.contentId, versionId: 'v1', mode: 'free', startedAt: position.updatedAt, completedAt: null })
    await listeningRepository.saveProgress(position)
    expect(await listeningRepository.getProgressForVersion(position.contentId, 'v1')).toEqual(position)
    expect(await listeningRepository.getProgressForVersion(position.contentId, 'v2')).toBeUndefined()
  })
})
