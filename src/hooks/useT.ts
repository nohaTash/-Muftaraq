import { useCallback } from 'react'
import { dictionaries } from '@/locales'
import type { TranslationKey } from '@/locales/types'
import { usePreferences } from '@/stores/preferencesStore'

/**
 * Translation hook. Usage inside a component:
 *   const t = useT()
 *   <h1>{t('nav.app.home')}</h1>
 * When the language changes, every component using `t` re-renders with new text.
 */
export function useT() {
  const locale = usePreferences((s) => s.locale)
  return useCallback((key: TranslationKey) => dictionaries[locale][key], [locale])
}
