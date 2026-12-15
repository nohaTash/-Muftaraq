import { describe, expect, it } from 'vitest'
import { buildJourneys } from '@/features/home/personalPathData'
import { coverageByMedia } from '@/features/player/listeningMath'
import type { Content } from '@/types/media'
import type { LearningEvent, ListeningInterval, SessionEvidence } from '@/types/listening'

const at = '2026-12-16T09:00:00Z'
const names = (id: string) => ({ ar: id, en: id })
const episode = (id: string): Content => ({
  id, versionId: `${id}-v1`, programId: 'P', type: 'traditional', origin: 'real',
  title: names(id), description: names(id), audio: { id: `${id}-media`, durationMs: 360_000 } as Content['audio'],
  segments: [{ id: `${id}-s`, contentId: id, index: 0, startMs: 0, endMs: 120_000, title: names(id) }],
})
const catalog = new Map([['A', episode('A')], ['B', episode('B')]])
const get = (id: string) => catalog.get(id)
const event = (contentId: string, order: number, kind: LearningEvent['kind'], sessionId = 's'): LearningEvent =>
  ({ sessionId, contentId, versionId: `${contentId}-v1`, mediaId: `${contentId}-media`, order, kind, at, positionMs: 0 })
const heard = (from: LearningEvent, startMs: number, endMs: number): ListeningInterval => ({
  sessionId: from.sessionId, contentId: from.contentId, versionId: from.versionId, mediaId: from.mediaId,
  visit: from.order, startMs, endMs, wallMs: (endMs - startMs) / 2, recordedAt: at,
})
const trace = (events: LearningEvent[], intervals: ListeningInterval[], id = 's'): SessionEvidence => ({
  session: { id, contentId: 'A', versionId: 'A-v1', mode: 'interactive', startedAt: at, completedAt: null }, events, intervals,
})

describe('personal path', () => {
  it('measures each visit before its transition and keeps distinct sessions and repeat visits', () => {
    const origin = event('A', 1, 'original')
    const branch = event('B', 4, 'clip')
    const back = event('A', 6, 'return')
    const again = event('B', 8, 'clip')
    const other = event('A', 1, 'original', 'other')
    const intervals = [heard(origin, 0, 80_000), heard(origin, 60_000, 100_000), heard(branch, 1000, 5000),
      heard(back, 100_000, 120_000), heard(again, 1000, 2000), heard(other, 0, 120_000)]
    const journeys = buildJourneys(get, [
      trace([origin, event('A', 3, 'decision'), branch, back, again], intervals),
      trace([other], [heard(other, 0, 120_000)], 'other'),
    ], [])
    expect(journeys).toHaveLength(2)
    expect(journeys[0].stops.map((stop) => [stop.content.id, stop.heardMs])).toEqual([
      ['A', 100_000], ['B', 4000], ['A', 20_000], ['B', 1000],
    ])
    expect(journeys[0].stops[0].sections).toHaveLength(1)
  })

  it('excludes failed destination starts and separates otherwise identical media clocks', () => {
    expect(buildJourneys(get, [trace([event('B', 2, 'unavailable')], [])], [])).toEqual([])
    const a = heard(event('A', 1, 'original'), 0, 10_000)
    const groups = coverageByMedia([a, { ...a, versionId: 'A-v2' }, { ...a, mediaId: 'alternate' }, a])
    expect(groups.map((group) => [group.uniqueMs, group.mediaMs, group.wallMs])).toEqual([
      [10_000, 20_000, 10_000], [10_000, 10_000, 5000], [10_000, 10_000, 5000],
    ])
  })
})
