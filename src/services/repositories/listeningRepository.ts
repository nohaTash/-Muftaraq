import { promisify, withStore } from '@/services/db/database'
import type {
  DailyListeningBalance,
  ListeningInterval,
  ListeningSession,
  PlaybackProgress,
} from '@/types/listening'

/** Persistence for sessions, actual listened intervals, resume progress and daily balance. */
export const listeningRepository = {
  saveSession: (session: ListeningSession) => withStore('sessions', 'readwrite', (s) => promisify(s.put(session))),

  getSession: (id: string) =>
    withStore('sessions', 'readonly', (s) => promisify(s.get(id) as IDBRequest<ListeningSession | undefined>)),

  addInterval: (interval: Omit<ListeningInterval, 'id'>) =>
    withStore('intervals', 'readwrite', (s) => promisify(s.add(interval))),

  getIntervals: (sessionId: string) =>
    withStore('intervals', 'readonly', (s) =>
      promisify(s.index('bySession').getAll(sessionId) as IDBRequest<ListeningInterval[]>),
    ),

  saveProgress: (progress: PlaybackProgress) => withStore('progress', 'readwrite', (s) => promisify(s.put(progress))),

  getProgress: (contentId: string) =>
    withStore('progress', 'readonly', (s) => promisify(s.get(contentId) as IDBRequest<PlaybackProgress | undefined>)),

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
