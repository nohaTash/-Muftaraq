import { Link, NavLink } from 'react-router'
import { ArrowLeft, ArrowRight, PanelLeftClose, PanelRightClose } from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { IconButton } from '@/components/ui/IconButton'
import { useT } from '@/hooks/useT'
import { studioNav } from '@/routes/navigation'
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
        <ul className="flex flex-col gap-0.5">
          {studioNav.map(({ section, labelKey, icon: Icon }) => (
            <li key={section}>
              <NavLink
                to={paths.studio.section(workspaceId, section)}
                onClick={onNavigate}
                aria-label={compact ? t(labelKey) : undefined}
                title={compact ? t(labelKey) : undefined}
                className={({ isActive }) =>
                  cn(
                    'pressable relative flex min-h-10 items-center gap-3 rounded-sm px-3 text-body',
                    compact && 'justify-center px-0',
                    isActive ? 'bg-elevated font-medium text-ink' : 'text-ink-muted hover:bg-elevated hover:text-ink',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'brand-path absolute start-0 top-2 bottom-2 w-[3px] rounded-full transition-opacity duration-200',
                        isActive ? 'opacity-100' : 'opacity-0',
                      )}
                    />
                    <Icon className="size-5 shrink-0" strokeWidth={isActive ? 2 : 1.75} aria-hidden="true" />
                    {compact ? null : <span className="truncate">{t(labelKey)}</span>}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className={cn('flex items-center gap-1 border-t border-line p-3', compact && 'flex-col px-2')}>
        <Link
          to={paths.app.home}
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
