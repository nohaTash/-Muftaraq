import { AudioLines, ChartLine, CircleUser, LayoutDashboard, Settings, type LucideIcon } from 'lucide-react'
import type { TranslationKey } from '@/locales/types'
import { paths, type StudioSection } from '@/routes/paths'

type StudioTab = {
  section: StudioSection
  label: TranslationKey
  /** One short line under the tab saying what it is for. */
  hint: TranslationKey
  panel?: string
}

type Destination = {
  section: StudioSection
  label: TranslationKey
  icon: LucideIcon
  tabs: StudioTab[]
}

export const destinations: Destination[] = [
  { section: 'overview', label: 'nav.studio.overview', icon: LayoutDashboard, tabs: [] },
  {
    section: 'analytics', label: 'nav.studio.hub', icon: ChartLine,
    tabs: [
      { section: 'analytics', label: 'nav.studio.analytics', hint: 'studio.tabHint.analytics' },
      { section: 'analytics', label: 'nav.studio.gaps', hint: 'studio.tabHint.gaps', panel: 'gaps' },
      { section: 'opportunities', label: 'nav.studio.opportunities', hint: 'studio.tabHint.opportunities' },
      { section: 'archive', label: 'nav.studio.insights', hint: 'studio.tabHint.insights' },
    ],
  },
  {
    section: 'connect', label: 'nav.studio.connect', icon: CircleUser,
    tabs: [
      { section: 'connect', label: 'nav.studio.directory', hint: 'studio.tabHint.directory' },
      { section: 'connect', label: 'nav.studio.shortlist', hint: 'studio.tabHint.shortlist', panel: 'shortlist' },
      { section: 'connect', label: 'nav.studio.invitations', hint: 'studio.tabHint.invitations', panel: 'invitations' },
    ],
  },
  {
    section: 'content', label: 'nav.studio.workspace', icon: AudioLines,
    tabs: [
      { section: 'content', label: 'nav.studio.library', hint: 'studio.tabHint.library' },
      { section: 'production', label: 'nav.studio.preparation', hint: 'studio.tabHint.preparation' },
    ],
  },
  { section: 'settings', label: 'nav.studio.preferences', icon: Settings, tabs: [] },
]

export function tabPath(workspaceId: string, tab: StudioTab) {
  return paths.studio.section(workspaceId, tab.section) + (tab.panel ? `?tab=${tab.panel}` : '')
}