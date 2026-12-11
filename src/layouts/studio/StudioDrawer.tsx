import { useEffect, useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { X } from 'lucide-react'
import { IconButton } from '@/components/ui/IconButton'
import { useT } from '@/hooks/useT'
import { usePreferences } from '@/stores/preferencesStore'
import { StudioSidebar } from './StudioSidebar'

/**
 * Below 1024px the Studio sidebar becomes a slide-in drawer from the
 * inline-start edge (right in Arabic, left in English).
 */
type StudioDrawerProps = { open: boolean; onClose: () => void; workspaceId: string }

export function StudioDrawer({ open, onClose, workspaceId }: StudioDrawerProps) {
  const t = useT()
  const rtl = usePreferences((s) => s.locale) === 'ar'
  const reduceMotion = useReducedMotion()
  const panelRef = useRef<HTMLDivElement>(null)

  // While open: Escape closes, Tab stays inside the drawer, the page behind
  // can't scroll, and focus returns to the menu button on close.
  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    const focusables = () => Array.from(panelRef.current?.querySelectorAll<HTMLElement>('a[href], button') ?? [])
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose()
      if (e.key !== 'Tab') return
      const items = focusables()
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last?.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    focusables()[0]?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
      opener?.focus()
    }
  }, [open, onClose])

  const hiddenX = reduceMotion ? 0 : rtl ? '100%' : '-100%'

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[var(--mf-z-sheet)] lg:hidden">
          <motion.div
            className="absolute inset-0 bg-scrim"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={t('nav.studio.label')}
            className="absolute inset-y-0 start-0 w-[min(86vw,var(--mf-studio-sidebar))] overscroll-contain border-e border-line bg-surface shadow-lg"
            initial={{ x: hiddenX, opacity: reduceMotion ? 0 : 1 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: hiddenX, opacity: reduceMotion ? 0 : 1, transition: { duration: 0.2, ease: [0.32, 0.72, 0, 1] } }}
            transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
          >
            <div className="absolute end-2 top-2.5">
              <IconButton label={t('studio.closeMenu')} icon={<X aria-hidden="true" />} onClick={onClose} />
            </div>
            <StudioSidebar workspaceId={workspaceId} compact={false} onNavigate={onClose} />
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  )
}
