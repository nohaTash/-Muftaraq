import { RotateCw } from 'lucide-react'
import { StateView } from '@/components/feedback/StateView'
import { Button, ButtonLink } from '@/components/ui/Button'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'

/** Shown by React Router when a page throws while rendering or loading. */
export default function RouteErrorPage() {
  const t = useT()
  return (
    <main id="main" className="flex min-h-dvh items-center justify-center bg-canvas">
      <StateView
        tone="error"
        headingLevel="h1"
        icon={<RotateCw />}
        title={t('state.error.title')}
        body={t('state.error.body')}
        action={
          <>
            <Button onClick={() => window.location.reload()}>{t('state.retry')}</Button>
            <ButtonLink to={paths.app.home} variant="secondary">
              {t('state.goHome')}
            </ButtonLink>
          </>
        }
      />
    </main>
  )
}
