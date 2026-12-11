import type { LucideIcon } from 'lucide-react'
import {
  Archive,
  AudioLines,
  ChartLine,
  CircleUser,
  Compass,
  House,
  LayoutDashboard,
  LibraryBig,
  Lightbulb,
  Settings,
  Sparkles,
} from 'lucide-react'
import type { TranslationKey } from '@/locales/types'
import { paths, type StudioSection } from './paths'

export interface AppNavItem {
  to: string
  labelKey: TranslationKey
  icon: LucideIcon
}

/** The five persistent App tabs (spec ch.05). Order = visual order. */
export const appNav: AppNavItem[] = [
  { to: paths.app.home, labelKey: 'nav.app.home', icon: House },
  { to: paths.app.explore, labelKey: 'nav.app.explore', icon: Compass },
  { to: paths.app.ai, labelKey: 'nav.app.ai', icon: Sparkles },
  { to: paths.app.knowledge, labelKey: 'nav.app.knowledge', icon: LibraryBig },
  { to: paths.app.profile, labelKey: 'nav.app.profile', icon: CircleUser },
]

export interface StudioNavItem {
  section: StudioSection
  labelKey: TranslationKey
  icon: LucideIcon
}

/** The six Studio workspace sections (spec ch.05). */
export const studioNav: StudioNavItem[] = [
  { section: 'overview', labelKey: 'nav.studio.overview', icon: LayoutDashboard },
  { section: 'content', labelKey: 'nav.studio.content', icon: AudioLines },
  { section: 'analytics', labelKey: 'nav.studio.analytics', icon: ChartLine },
  { section: 'opportunities', labelKey: 'nav.studio.opportunities', icon: Lightbulb },
  { section: 'archive', labelKey: 'nav.studio.archive', icon: Archive },
  { section: 'settings', labelKey: 'nav.studio.settings', icon: Settings },
]
