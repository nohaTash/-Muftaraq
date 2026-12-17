import { Link } from 'react-router'
import { ArrowLeft, ArrowRight, PanelLeftClose, PanelRightClose } from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { IconButton } from '@/components/ui/IconButton'
import { useT } from '@/hooks/useT'
import { destinations } from './studioDestinations'
import { useStudioLocation } from './useStudioLocation'
import { paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'
import { cn } from '@/utils/cn'
import { WorkspaceSwitcher } from './WorkspaceSwitcher'

/**
 * Sidebar content, shared by the desktop sidebar and the mobile drawer.
 * `compact` = the 72px icon-only desktop mode.
 */
type StudioSidebarProps = {
  workspaceId: string
  compact: boolean
  /** Desktop only: show the collapse/expand control. */
  onToggleCompact?: () => void
  onNavigate?: () => void
}

export function StudioSidebar({ workspaceId, compact, onToggleCompact, onNavigate }: StudioSidebarProps) {
  const t = useT()
  const { destination } = useStudioLocation()
  const rtl = usePreferences((s) => s.locale) === 'ar'
  // "Back" points toward the reading start: right in Arabic, left in English.
  const BackIcon = rtl ? ArrowRight : ArrowLeft
  // Panel icons mirror so the arrow points toward the sidebar edge.
  const CollapseIcon = rtl ? PanelRightClose : PanelLeftClose

  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-[var(--mf-studio-topbar)] items-center gap-2 px-4', compact && 'justify-center px-0')}>
        <Logo variant="mark" className="h-8" />
        {compact ? null : <span className="text-body font-semibold text-ink">{t('brand.studio')}</span>}
      </div>

      <div className={cn('px-3 pb-3', compact && 'px-2')}>
        <WorkspaceSwitcher compact={compact} />
      </div>

      <nav aria-label={t('nav.studio.label')} className="flex-1 overflow-y-auto px-3">
        <ul className="flex min-h-full flex-col gap-1 pb-3">
          {destinations.map(({ section, label, icon: Icon }) => {
            const active = section === destination.section
            return (
              <li key={section} className={section === 'settings' ? 'mt-auto pt-4' : undefined}>
                <Link
                  to={paths.studio.section(workspaceId, section)}
                  onClick={onNavigate}
                  aria-current={active ? 'location' : undefined}
                  aria-label={compact ? t(label) : undefined}
                  title={compact ? t(label) : undefined}
                  className={cn(
                    'pressable relative flex min-h-11 items-center gap-3 rounded-sm px-3 text-body',
                    compact && 'justify-center px-0',
                    active ? 'bg-elevated font-semibold text-ink' : 'text-ink-muted hover:bg-elevated hover:text-ink',
                  )}
                >
                  {active && <span aria-hidden="true" className="brand-path absolute start-0 inset-y-2 w-[3px] rounded-full" />}
                  <Icon className="size-5 shrink-0" strokeWidth={active ? 2 : 1.75} aria-hidden="true" />
                  {!compact && <span className="truncate">{t(label)}</span>}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className={cn('flex items-center gap-1 border-t border-line p-3', compact && 'flex-col px-2')}>
        {/* Back to the shared home page that leads to both the Studio and the listener app. */}
        <Link
          to={paths.welcome}
          title={compact ? t('studio.backToApp') : undefined}
          aria-label={compact ? t('studio.backToApp') : undefined}
          className={cn(
            'pressable flex min-h-11 flex-1 items-center gap-2 rounded-sm px-3 text-body text-ink-muted hover:bg-elevated hover:text-ink',
            compact && 'justify-center px-0',
          )}
        >
          <BackIcon className="size-5 shrink-0" aria-hidden="true" />
          {compact ? null : t('studio.backToApp')}
        </Link>
        {onToggleCompact ? (
          <IconButton
            label={compact ? t('studio.expandSidebar') : t('studio.collapseSidebar')}
            icon={<CollapseIcon aria-hidden="true" className={cn(compact && '-scale-x-100')} />}
            onClick={onToggleCompact}
          />
        ) : null}
      </div>
    </div>
  )
}
