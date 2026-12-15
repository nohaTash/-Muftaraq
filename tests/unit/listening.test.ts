import { IDBFactory } from 'fake-indexeddb'
import { validateCatalog, seedContents } from '@/data/seed/catalog'
import {
  FREE_DAILY_ALLOWANCE_MS,
  coveredMs,
  formatClock,
  localDateKey,
  mergeIntervals,
  remainingAllowanceMs,
  segmentAt,
} from '@/features/player/listeningMath'
import { resetDatabaseConnection } from '@/services/db/database'
import { listeningRepository } from '@/services/repositories/listeningRepository'

describe('seed catalog', () => {
  it('passes integrity validation (references, contiguous segment timing)', () => {
    expect(validateCatalog()).toEqual([])
  })

  it('detects broken timing and references', () => {
    const broken = structuredClone(seedContents)
    broken[0].segments[2].startMs += 1000
    broken[1].programId = 'PRG-NOPE'
    const problems = validateCatalog(broken)
    expect(problems).toContain('CC-WMEG-02-S3: gap/overlap with previous segment')
    expect(problems).toContain('EP-001: unknown program PRG-NOPE')
  })

  it('only real CC-licensed episodes are playable; fictional records have no audio', () => {
    const playable = seedContents.filter((c) => c.audio)
    expect(playable.map((c) => c.id)).toEqual(['CC-WMEG-02', 'CC-WMEG-01'])
    expect(playable.every((c) => c.origin === 'real' && c.audio?.license.name === 'CC BY-SA 4.0')).toBe(true)
    expect(playable[0].origin).toBe('real')
    expect(playable[0].audio?.license.name).toBe('CC BY-SA 4.0')
    expect(seedContents.filter((c) => c.origin === 'fictional').every((c) => c.audio === null)).toBe(true)
  })

  it('rejects playable content without complete attribution', () => {
    const broken = structuredClone(seedContents)
    broken[0].audio!.license.sourceUrl = ''
    expect(validateCatalog(broken)).toContain('CC-WMEG-02: incomplete licence/attribution')
  })
})

describe('listening math', () => {
  it('summary coverage is the union of intervals, not the last position (AT-11 basis)', () => {
    const intervals = [
      { startMs: 0, endMs: 10_000 },
      { startMs: 5_000, endMs: 15_000 }, // replay overlap
      { startMs: 60_000, endMs: 70_000 }, // after a seek
    ]
    expect(mergeIntervals(intervals)).toEqual([
      { startMs: 0, endMs: 15_000 },
      { startMs: 60_000, endMs: 70_000 },
    ])
    expect(coveredMs(intervals)).toBe(25_000)
  })

  it('ignores empty or inverted intervals', () => {
    expect(coveredMs([{ startMs: 5, endMs: 5 }, { startMs: 9, endMs: 3 }])).toBe(0)
  })

  it('allowance never goes negative', () => {
    expect(remainingAllowanceMs(0)).toBe(FREE_DAILY_ALLOWANCE_MS)
    expect(remainingAllowanceMs(FREE_DAILY_ALLOWANCE_MS + 1)).toBe(0)
  })

  it('formats clock and finds segments', () => {
    expect(formatClock(754_000)).toBe('12:34')
    expect(formatClock(3_754_000)).toBe('1:02:34')
    const segs = seedContents[0].segments
    expect(segmentAt(segs, 0)?.id).toBe('CC-WMEG-02-S1')
    expect(segmentAt(segs, 305_000)?.id).toBe('CC-WMEG-02-S2')
    expect(segmentAt(segs, 1_494_613)?.id).toBe('CC-WMEG-02-S5')
    expect(localDateKey(new Date(2026, 11, 5))).toBe('2026-12-05')
  })
})

describe('listening repository (IndexedDB)', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory()
    resetDatabaseConnection()
  })

  it('stores intervals per session and progress per content', async () => {
    await listeningRepository.addInterval({ sessionId: 's1', contentId: 'EP-001', startMs: 0, endMs: 5000, wallMs: 5000, recordedAt: 'x' })
    await listeningRepository.addInterval({ sessionId: 's2', contentId: 'EP-001', startMs: 0, endMs: 1000, wallMs: 1000, recordedAt: 'x' })
    expect(await listeningRepository.getIntervals('s1')).toHaveLength(1)

    await listeningRepository.saveProgress({ contentId: 'EP-001', sessionId: 's1', positionMs: 5000, durationMs: 720_000, completed: false, updatedAt: 'x' })
    await listeningRepository.saveProgress({ contentId: 'EP-001', sessionId: 's1', positionMs: 9000, durationMs: 720_000, completed: false, updatedAt: 'y' })
    expect((await listeningRepository.getProgress('EP-001'))?.positionMs).toBe(9000)
    expect(await listeningRepository.listProgress()).toHaveLength(1)
  })

  it('accumulates daily usage without losing concurrent updates', async () => {
    await Promise.all([listeningRepository.addUsage('2026-12-05', 1000), listeningRepository.addUsage('2026-12-05', 2500)])
    expect((await listeningRepository.getBalance('2026-12-05')).usedMs).toBe(3500)
    expect((await listeningRepository.getBalance('2026-12-06')).usedMs).toBe(0)
  })
})
