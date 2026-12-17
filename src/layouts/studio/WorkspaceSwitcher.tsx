import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Check, ChevronsUpDown } from 'lucide-react'
import { seedWorkspaces, type Workspace } from '@/data/seed/workspaces'
import { useDismiss } from '@/hooks/useDismiss'
import { useT } from '@/hooks/useT'
import { usePreferences } from '@/stores/preferencesStore'
import { tabPath } from './studioDestinations'
import { cn } from '@/utils/cn'
import { useStudioLocation } from './useStudioLocation'

/** First letter tile — a neutral workspace avatar (no invented logos). */
function WorkspaceInitial({ workspace }: { workspace: Workspace }) {
  const locale = usePreferences((s) => s.locale)
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-9 shrink-0 items-center justify-center rounded-sm text-body font-semibold',
        workspace.type === 'creator' ? 'bg-accent-soft text-accent-ink' : 'bg-ai-soft text-ai-ink',
      )}
    >
      {workspace.name[locale].charAt(0)}
    </span>
  )
}

/**
 * Switches workspace while keeping the current section (spec ch.11).
 * Unsaved-change guards and preview stop are added once editing exists (Phase 06+).
 */
export function WorkspaceSwitcher({ compact }: { compact: boolean }) {
  const t = useT()
  const locale = usePreferences((s) => s.locale)
  const { workspace, destination, activeTab } = useStudioLocation()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const reduceMotion = useReducedMotion()
  const close = useCallback(() => setOpen(false), [])
  useDismiss(ref, open, close)

  if (!workspace) return null

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={compact ? `${t('studio.switchWorkspace')}: ${workspace.name[locale]}` : undefined}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'pressable flex w-full items-center gap-3 rounded-sm p-1.5 text-start hover:bg-elevated',
          compact && 'justify-center',
        )}
      >
        <WorkspaceInitial workspace={workspace} />
        {compact ? null : (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-body font-semibold text-ink">{workspace.name[locale]}</span>
              <span className="block text-caption text-ink-muted">
                {t(`studio.workspaceType.${workspace.type}`)}
              </span>
            </span>
            <ChevronsUpDown className="size-4 text-ink-muted" aria-hidden="true" />
          </>
        )}
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.97, y: reduceMotion ? 0 : -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
            style={{ transformOrigin: 'top' }}
            className="absolute inset-x-0 top-full z-[var(--mf-z-overlay)] mt-1 min-w-56 rounded-md border border-line bg-surface p-1 shadow-lg"
          >
            <p className="px-2.5 pt-1.5 pb-1 text-caption text-ink-muted">{t('studio.switchWorkspace')}</p>
            <ul>
              {seedWorkspaces.map((ws) => {
                const current = ws.id === workspace.id
                return (
                  <li key={ws.id}>
                    <Link
                      to={tabPath(ws.id, activeTab ?? destination)}
                      onClick={close}
                      aria-current={current ? 'true' : undefined}
                      className="flex items-center gap-3 rounded-sm p-1.5 hover:bg-elevated"
                    >
                      <WorkspaceInitial workspace={ws} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-body text-ink">{ws.name[locale]}</span>
                        <span className="block text-caption text-ink-muted">
                          {t(`studio.workspaceType.${ws.type}`)}
                        </span>
                      </span>
                      {ws.demo ? (
                        <span className="rounded-full bg-warning/12 px-2 py-0.5 text-caption text-warning-ink">
                          {t('studio.demoFictional')}
                        </span>
                      ) : null}
                      {current ? <Check className="size-4 text-accent-ink" aria-hidden="true" /> : null}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
