import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { detectDeviceLocale } from '@/locales'
import type { Locale } from '@/locales/types'
import type { DecisionSeconds } from '@/types/branching'

export type ThemePreference = 'system' | 'light' | 'dark'

interface PreferencesState {
  locale: Locale
  theme: ThemePreference
  decisionSeconds: DecisionSeconds
  listeningHistory: boolean
  /** Studio desktop sidebar: 248px expanded / 72px collapsed (spec ch.15). */
  studioSidebarCollapsed: boolean
  setLocale: (locale: Locale) => void
  setTheme: (theme: ThemePreference) => void
  setDecisionSeconds: (seconds: DecisionSeconds) => void
  setListeningHistory: (enabled: boolean) => void
  toggleStudioSidebar: () => void
}

/**
 * Simple user preferences, persisted to LocalStorage (spec ch.18:
 * "LocalStorage (simple preferences only)"). Larger data will use IndexedDB later.
 *
 * Zustand = a tiny shared-state library. Any component can read a value with
 * `usePreferences((s) => s.locale)` and re-renders only when that value changes.
 */
export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      locale: detectDeviceLocale(),
      theme: 'system',
      decisionSeconds: 15,
      listeningHistory: false,
      studioSidebarCollapsed: false,
      setLocale: (locale) => set({ locale }),
      setTheme: (theme) => set({ theme }),
      setDecisionSeconds: (decisionSeconds) => set({ decisionSeconds }),
      setListeningHistory: (listeningHistory) => set({ listeningHistory }),
      toggleStudioSidebar: () => set((s) => ({ studioSidebarCollapsed: !s.studioSidebarCollapsed })),
    }),
    {
      // Must match the key read by the pre-paint script in index.html.
      name: 'muftaraq:preferences',
      version: 1,
      partialize: (s) => ({ locale: s.locale, theme: s.theme, studioSidebarCollapsed: s.studioSidebarCollapsed, decisionSeconds: s.decisionSeconds, listeningHistory: s.listeningHistory }),
    },
  ),
)
