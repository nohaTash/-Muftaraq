import { Languages, Monitor, Moon, Sun } from 'lucide-react'
import { IconButton } from '@/components/ui/IconButton'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useResolvedTheme } from '@/hooks/useApplyPreferences'
import { useT } from '@/hooks/useT'
import type { Locale } from '@/locales/types'
import { usePreferences, type ThemePreference } from '@/stores/preferencesStore'

/** Full language + theme settings (used in Profile). */
export function DisplayPreferences() {
  const t = useT()
  const locale = usePreferences((s) => s.locale)
  const theme = usePreferences((s) => s.theme)
  const setLocale = usePreferences((s) => s.setLocale)
  const setTheme = usePreferences((s) => s.setTheme)

  return (
    <div className="flex flex-col gap-6">
      <SegmentedControl<Locale>
        legend={t('pref.language')}
        value={locale}
        onChange={setLocale}
        options={[
          { value: 'ar', label: t('pref.language.ar') },
          { value: 'en', label: t('pref.language.en') },
        ]}
      />
      <SegmentedControl<ThemePreference>
        legend={t('pref.theme')}
        value={theme}
        onChange={setTheme}
        options={[
          { value: 'system', label: t('pref.theme.system'), icon: <Monitor aria-hidden="true" /> },
          { value: 'light', label: t('pref.theme.light'), icon: <Sun aria-hidden="true" /> },
          { value: 'dark', label: t('pref.theme.dark'), icon: <Moon aria-hidden="true" /> },
        ]}
      />
    </div>
  )
}

/** Compact icon toggles for headers/top bars. */
export function QuickThemeToggle() {
  const t = useT()
  const resolved = useResolvedTheme()
  const setTheme = usePreferences((s) => s.setTheme)
  return (
    <IconButton
      label={t('pref.toggleTheme')}
      icon={resolved === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
      onClick={() => setTheme(resolved === 'dark' ? 'light' : 'dark')}
    />
  )
}

export function QuickLanguageToggle() {
  const t = useT()
  const locale = usePreferences((s) => s.locale)
  const setLocale = usePreferences((s) => s.setLocale)
  return (
    <IconButton
      label={t('pref.switchLanguage')}
      icon={<Languages aria-hidden="true" />}
      onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
    />
  )
}
