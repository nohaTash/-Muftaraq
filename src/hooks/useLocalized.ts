import { useCallback } from 'react'
import { usePreferences } from '@/stores/preferencesStore'
import type { Bilingual } from '@/types/media'

/** Picks the current language from seed/content data: `pick(content.title)`. */
export function useLocalized() {
  const locale = usePreferences((s) => s.locale)
  return useCallback((text: Bilingual) => text[locale], [locale])
}

/** "12 minutes" / "12 دقيقة" via Intl (digits stay Latin in both languages). */
export function formatMinutes(ms: number, locale: 'ar' | 'en') {
  const minutes = Math.max(0, Math.ceil(ms / 60_000))
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-u-nu-latn' : 'en', {
    style: 'unit',
    unit: 'minute',
    unitDisplay: 'long',
  }).format(minutes)
}
