import { useCallback, useId, useRef, useState } from 'react'
import { Bell, CircleUser } from 'lucide-react'
import { Link } from 'react-router'
import { IconButton } from '@/components/ui/IconButton'
import { useDismiss } from '@/hooks/useDismiss'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'

export function HomeHeaderActions() {
  const t = useT()
  const id = useId()
  const container = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(container, open, close)
  return (
    <>
      <div ref={container} className="relative">
        <IconButton
          label={t('home.notifications')}
          icon={<Bell aria-hidden="true" />}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((value) => !value)}
        />
        <div id={id} hidden={!open} className="absolute end-0 top-full z-[var(--mf-z-overlay)] mt-2 w-56 rounded-md border border-line bg-surface p-4 shadow-lg sm:w-64">
          <p className="text-body font-semibold text-ink">{t('home.notifications')}</p>
          <p role="status" className="mt-1 text-small text-ink-muted">{t('home.notificationsUnavailable')}</p>
        </div>
      </div>
      <Link to={paths.app.profile} aria-label={t('home.openProfile')} className="pressable grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink hover:bg-elevated">
        <CircleUser className="size-5" aria-hidden="true" />
      </Link>
    </>
  )
}
