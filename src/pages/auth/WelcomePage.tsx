import { Logo } from '@/components/brand/Logo'
import { QuickLanguageToggle, QuickThemeToggle } from '@/components/preferences/PreferenceControls'
import { ForkChooser } from '@/features/hub/ForkChooser'
import { ForWhom } from '@/features/hub/ForWhom'
import { HeroPath } from '@/features/hub/HeroPath'
import { HowItWorks } from '@/features/hub/HowItWorks'
import { PlatformsOverview } from '@/features/hub/PlatformsOverview'
import { useT } from '@/hooks/useT'

/**
 * Shared hub (/auth/welcome): introduces MUFTARAQ and forks into the two platforms.
 * Editorial personality: generous space, display type, the logo leads.
 * Real sign-in/registration (UF-01) is a later phase; the page says so plainly.
 */
export default function WelcomePage() {
  const t = useT()
  return (
    <div className="min-h-dvh bg-canvas">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <header className="flex items-center justify-end gap-1 pt-[max(1rem,env(safe-area-inset-top))]">
          <QuickLanguageToggle />
          <QuickThemeToggle />
        </header>

        <main id="main">
          <section className="pt-6 pb-16 sm:pt-10 sm:pb-24">
            {/* Headline beside an illustration of the idea: one episode forking into knowledge paths. */}
            <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div>
                <Logo variant="wordmark" className="h-20 sm:h-28" />
                <h1 className="mt-10 max-w-[20ch] text-h1 text-ink sm:mt-14 sm:text-display text-balance">
                  {t('welcome.headline')}
                </h1>
                <p className="mt-5 max-w-[56ch] text-body-lg text-ink-muted text-pretty">{t('welcome.body')}</p>
              </div>
              <HeroPath />
            </div>

            <div className="mt-10 sm:mt-12">
              <ForkChooser />
            </div>
            <p className="mt-6 ms-[44px] text-small text-ink-muted sm:ms-auto sm:max-w-[440px]">{t('welcome.authNote')}</p>
          </section>

          <div className="flex flex-col gap-16 pb-16">
            <HowItWorks />
            <ForWhom />
            <PlatformsOverview />
          </div>
        </main>

        <footer className="border-t border-line py-8 text-small text-ink-muted">{t('welcome.footer')}</footer>
      </div>
    </div>
  )
}
