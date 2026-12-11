import { SearchX } from 'lucide-react'
import { StateView } from '@/components/feedback/StateView'
import { ButtonLink } from '@/components/ui/Button'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'

export default function NotFoundPage() {
  const t = useT()
  return (
    <main id="main" className="flex min-h-dvh items-center justify-center bg-canvas">
      <StateView
        headingLevel="h1"
        icon={<SearchX />}
        title={t('state.notFound.title')}
        body={t('state.notFound.body')}
        action={<ButtonLink to={paths.app.home}>{t('state.goHome')}</ButtonLink>}
      />
    </main>
  )
}
