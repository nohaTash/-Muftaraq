import { Building2 } from 'lucide-react'
import { ScreenScaffold } from '@/components/layout/ScreenScaffold'
import { DisplayPreferences } from '@/components/preferences/PreferenceControls'
import { ButtonLink } from '@/components/ui/Button'
import { useT } from '@/hooks/useT'
import { DEFAULT_WORKSPACE_ID, paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'

/**
 * Profile (APP-08). Already working in Phase 01: language + theme preferences
 * and the entry into Studio. Account, consents and subscription come later.
 */
export default function ProfilePage() {
  const t = useT()
  const listeningHistory = usePreferences((state) => state.listeningHistory)
  const setListeningHistory = usePreferences((state) => state.setListeningHistory)
  return (
    <ScreenScaffold screenId="APP-08">
      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="pref-display" className="rounded-md border border-line bg-surface p-5 sm:p-6">
          <h2 id="pref-display" className="text-h4 text-ink">
            {t('pref.section.display')}
          </h2>
          <p className="mt-1 mb-5 text-body text-ink-muted">{t('pref.section.display.hint')}</p>
          <DisplayPreferences />
          <label className="mt-4 flex min-h-11 items-center gap-3 text-body text-ink">
            <input type="checkbox" checked={listeningHistory} onChange={(event) => setListeningHistory(event.target.checked)} className="size-4 shrink-0 accent-accent" />
            {t('profile.listeningHistory')}
          </label>
        </section>

        <section aria-labelledby="pref-workspaces" className="flex flex-col rounded-md border border-line bg-surface p-5 sm:p-6">
          <h2 id="pref-workspaces" className="text-h4 text-ink">
            {t('profile.workspaces')}
          </h2>
          <p className="mt-1 text-body text-ink-muted">{t('profile.workspaces.hint')}</p>
          <div className="mt-auto pt-5">
            <ButtonLink to={paths.studio.section(DEFAULT_WORKSPACE_ID, 'overview')} variant="secondary">
              <Building2 aria-hidden="true" />
              {t('profile.openStudio')}
            </ButtonLink>
          </div>
        </section>
      </div>
    </ScreenScaffold>
  )
}
