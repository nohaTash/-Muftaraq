import { describe, expect, it } from 'vitest'
import { buildJourneys } from '@/features/home/personalPathData'
import type { Content } from '@/types/media'
import type { ListeningInterval } from '@/types/listening'

const episode = (id: string, minutes: number): Content => ({
  id, versionId: `${id}-v1`, programId: 'P', type: 'traditional', language: 'ar',
  title: { ar: id, en: id }, description: { ar: '', en: '' }, origin: 'real',
  audio: { durationMs: minutes * 60_000 } as Content['audio'],
  segments: [0, 1, 2].map((i) => ({ id: `${id}-S${i}`, contentId: id, index: i, startMs: i * 120_000, endMs: (i + 1) * 120_000, title: { ar: `s${i}`, en: `s${i}` } })),
}) as Content
const catalog = new Map([['A', episode('A', 6)], ['B', episode('B', 6)]])
const heard = (contentId: string, startMs: number, endMs: number, at: string, branch?: ListeningInterval['branch']): ListeningInterval =>
  ({ sessionId: 's', contentId, startMs, endMs, wallMs: endMs - startMs, recordedAt: at, ...(branch ? { branch } : {}) })

describe('personal path', () => {
  const move = (from: string, to: string, at: string, diveId = 'D1') => ({ fromContentId: from, fromMs: 60_000, toContentId: to, toMs: 0, diveId, at })
  const intervals = [
    heard('A', 0, 90_000, '2026-12-15T09:00:00Z'),
    heard('A', 60_000, 150_000, '2026-12-15T09:05:00Z'), // overlaps: counted once
    heard('A', 0, 999_000, '2026-12-15T09:06:00Z', { forkId: 'f', optionId: 'o', clipId: 'c', assetId: 'x' }), // branch clock: ignored
    heard('B', 0, 30_000, '2026-12-15T10:00:00Z'),
  ]

  it('is built only from forks actually taken; episodes heard on their own are not on it', () => {
    expect(buildJourneys((id) => catalog.get(id), intervals, [], [])).toEqual([])
    const [journey] = buildJourneys((id) => catalog.get(id), intervals, [], [move('A', 'B', '2026-12-15T09:59:00Z')])
    expect(journey.stops.map((stop) => stop.content.id)).toEqual(['A', 'B'])
    expect(journey.stops[0].heardMs).toBe(150_000)
    expect(journey.stops[0].sections.map((s) => s.index)).toEqual([0]) // section 1: only 30 s of 120 s heard
    expect(journey.stops[0].arrivedVia).toBeUndefined()
    expect(journey.stops[1].arrivedVia?.diveId).toBe('D1')
  })

  it('chains moves into one journey, ignores repeats, and opens a new journey for an unrelated move', () => {
    const journeys = buildJourneys((id) => catalog.get(id), intervals, [], [
      move('A', 'B', '2026-12-15T09:59:00Z'),
      move('A', 'B', '2026-12-15T10:01:00Z'), // same fork again
      move('B', 'A', '2026-12-15T10:05:00Z', 'D2'), // continues from B
      move('X', 'A', '2026-12-15T10:06:00Z'), // unknown episode: ignored
    ])
    expect(journeys).toHaveLength(1)
    expect(journeys[0].stops.map((stop) => stop.content.id)).toEqual(['A', 'B', 'A'])
  })
})
