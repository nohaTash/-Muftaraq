import { promisify, withStore } from '@/services/db/database'
import type {
  DailyListeningBalance,
  LearningEvent,
  ListeningInterval,
  ListeningSession,
  PlaybackProgress,
} from '@/types/listening'

const getSession = (id: string) =>
  withStore('sessions', 'readonly', (s) => promisify(s.get(id) as IDBRequest<ListeningSession | undefined>))

const getProgress = (contentId: string) =>
  withStore('progress', 'readonly', (s) => promisify(s.get(contentId) as IDBRequest<PlaybackProgress | undefined>))

/** Persistence for sessions, actual listened intervals, resume progress and daily balance. */
export const listeningRepository = {
  saveSession: (session: ListeningSession) => withStore('sessions', 'readwrite', (s) => promisify(s.put(session))),

  getSession,
  listSessions: () => withStore('sessions', 'readonly', (s) => promisify(s.getAll() as IDBRequest<ListeningSession[]>)),
  saveEvent: (event: LearningEvent) => withStore('learningEvents', 'readwrite', (s) => promisify(s.put(event))),
  getEvents: (sessionId: string) => withStore('learningEvents', 'readonly', (s) =>
    promisify(s.index('bySession').getAll(sessionId) as IDBRequest<LearningEvent[]>)),

  addInterval: (interval: Omit<ListeningInterval, 'id'>) =>
    withStore('intervals', 'readwrite', (s) => promisify(s.add(interval))),

  getIntervals: (sessionId: string) =>
    withStore('intervals', 'readonly', (s) =>
      promisify(s.index('bySession').getAll(sessionId) as IDBRequest<ListeningInterval[]>),
    ),

  saveProgress: (progress: PlaybackProgress) => withStore('progress', 'readwrite', (s) => promisify(s.put(progress))),

  getProgress,

  async getProgressForVersion(contentId: string, versionId: string) {
    const progress = await getProgress(contentId)
    if (!progress) return undefined
    const session = await getSession(progress.sessionId)
    return session?.contentId === contentId && session.versionId === versionId ? progress : undefined
  },

  listProgress: () =>
    withStore('progress', 'readonly', (s) => promisify(s.getAll() as IDBRequest<PlaybackProgress[]>)),

  getBalance: async (date: string): Promise<DailyListeningBalance> =>
    (await withStore('balance', 'readonly', (s) => promisify(s.get(date) as IDBRequest<DailyListeningBalance | undefined>))) ?? {
      date,
      usedMs: 0,
    },

  /** Adds played time to today's usage inside one transaction (no lost updates). */
  addUsage: (date: string, ms: number) =>
    withStore('balance', 'readwrite', async (s) => {
      const current = (await promisify(s.get(date) as IDBRequest<DailyListeningBalance | undefined>)) ?? { date, usedMs: 0 }
      const next = { date, usedMs: current.usedMs + ms }
      await promisify(s.put(next))
      return next
    }),
}
