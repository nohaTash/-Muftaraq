import { useCallback, useEffect, useState } from 'react'
import { audioEngine } from '@/features/player/audioEngine'
import { Link, Outlet } from 'react-router'
import { ChevronLeft, ChevronRight, Menu, SearchX } from 'lucide-react'
import { StateView } from '@/components/feedback/StateView'
import { QuickLanguageToggle, QuickThemeToggle } from '@/components/preferences/PreferenceControls'
import { ButtonLink } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { useT } from '@/hooks/useT'
import { tabPath } from './studioDestinations'
import { DEFAULT_WORKSPACE_ID, paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'
import { cn } from '@/utils/cn'
import './studio.css'
import { StudioDrawer } from './StudioDrawer'
import { StudioSidebar } from './StudioSidebar'
import { useStudioLocation } from './useStudioLocation'

/**
 * MUFTARAQ Studio shell (spec ch.11): workspace switcher, sidebar (248/72px),
 * 64px top bar with breadcrumbs, main area. Desktop-first; drawer below 1024px.
 */
export function StudioShell() {
  const t = useT()
  const locale = usePreferences((s) => s.locale)
  const collapsed = usePreferences((s) => s.studioSidebarCollapsed)
  const toggleSidebar = usePreferences((s) => s.toggleStudioSidebar)
  const { workspaceId, workspace, destination, activeTab } = useStudioLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  // Spec ch.11: App → Studio pauses personal playback (saved), no auto-resume.
  useEffect(() => {
    audioEngine.pause('context-switch')
  }, [])

  const sectionLabel = t(destination.label)
  const Separator = locale === 'ar' ? ChevronLeft : ChevronRight

  return (
    <div
      data-surface="studio"
      className={cn(
        // Personality: a compact workbench — 14px base, tabular numbers, crisp lines.
        'min-h-dvh bg-canvas text-body tabular-nums transition-[padding] duration-300 ease-out',
        collapsed ? 'lg:ps-[var(--mf-studio-sidebar-collapsed)]' : 'lg:ps-[var(--mf-studio-sidebar)]',
      )}
    >
      <aside
        className={cn(
          'fixed inset-y-0 start-0 z-[var(--mf-z-nav)] hidden border-e border-line bg-surface lg:block',
          'transition-[width] duration-300 ease-out',
          collapsed ? 'w-[var(--mf-studio-sidebar-collapsed)]' : 'w-[var(--mf-studio-sidebar)]',
        )}
      >
        <StudioSidebar workspaceId={workspaceId} compact={collapsed} onToggleCompact={toggleSidebar} />
      </aside>

      <StudioDrawer open={drawerOpen} onClose={closeDrawer} workspaceId={workspaceId} />

      <header className="sticky top-0 z-[var(--mf-z-sticky)] flex h-[var(--mf-studio-topbar)] items-center gap-2 border-b border-line bg-canvas/85 px-3 backdrop-blur-md sm:px-6">
        <IconButton
          className="lg:hidden"
          label={t('studio.openMenu')}
          icon={<Menu aria-hidden="true" />}
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen(true)}
        />
        <nav aria-label={t('studio.breadcrumb')} className="min-w-0 flex-1">
          <ol className="flex items-center gap-1.5 text-body">
            <li className="hidden truncate text-ink-muted sm:block">
              {workspace ? (
                <Link to={paths.studio.section(workspace.id, 'overview')} className="rounded-xs hover:text-ink">
                  {workspace.name[locale]}
                </Link>
              ) : (
                workspaceId
              )}
            </li>
            <li aria-hidden="true" className="hidden text-ink-muted sm:block">
              <Separator className="size-4" />
            </li>
            <li aria-current="page" className="truncate font-medium text-ink">
              {sectionLabel}
            </li>
          </ol>
        </nav>
        {workspace?.demo ? (
          <span className="hidden rounded-full border border-warning/40 bg-warning/10 px-2.5 py-0.5 text-caption text-warning-ink md:inline">
            {t('studio.demoFictional')}
          </span>
        ) : null}
        <QuickLanguageToggle />
        <QuickThemeToggle />
      </header>

      <main id="main" className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-5">
        {workspace ? (
          <>
            {destination.tabs.length > 0 && (
              <nav aria-label={sectionLabel} className="mb-4 flex flex-wrap gap-x-1 gap-y-1 border-b border-line">
                {destination.tabs.map((tab) => (
                  <Link
                    key={tab.label}
                    to={tabPath(workspaceId, tab)}
                    aria-current={activeTab === tab ? 'page' : undefined}
                    className={cn(
                      'pressable relative flex min-h-11 items-center rounded-xs px-1 text-body',
                      activeTab === tab ? 'font-semibold text-ink' : 'text-ink-muted hover:text-ink',
                    )}
                  >
                    {t(tab.label)}
                    {activeTab === tab && (
                      <span aria-hidden="true" className="brand-path absolute inset-x-0 bottom-0 h-[3px] rounded-full" />
                    )}
                  </Link>
                ))}
              </nav>
            )}
            <Outlet />
          </>
        ) : (
          <StateView
            headingLevel="h1"
            icon={<SearchX />}
            title={t('studio.unknownWorkspace')}
            body={t('studio.unknownWorkspace.body')}
            action={
              <ButtonLink to={paths.studio.section(DEFAULT_WORKSPACE_ID, 'overview')} variant="secondary">
                {t('nav.studio.overview')}
              </ButtonLink>
            }
          />
        )}
      </main>
    </div>
  )
}
