import { useLocation, useParams } from 'react-router'
import { findWorkspace } from '@/data/seed/workspaces'
import { destinations } from './studioDestinations'
import type { StudioSection } from '@/routes/paths'

/** Reads which workspace + section the Studio URL points to. */
export function useStudioLocation() {
  const { workspaceId } = useParams()
  const { pathname, search } = useLocation()
  const raw = pathname.split('/')[3]
  const segment = raw==='archive' ? 'opportunities' : ['research','branches'].includes(raw) || (raw==='content' && ['knowledge','review','publishing'].includes(new URLSearchParams(search).get('tab')??'')) ? 'production' : raw
  const destination = destinations.find((item) =>
    item.section === segment || item.tabs.some((tab) => tab.section === segment),
  ) ?? destinations[0]!
  const tabs = destination.tabs.filter((tab) => tab.section === segment)
  const panel = new URLSearchParams(search).get('tab')
  const activeTab = tabs.find((tab) => tab.panel === panel) ?? tabs[0]
  const section: StudioSection = activeTab?.section ?? destination.section
  return { workspaceId: workspaceId ?? '', workspace: findWorkspace(workspaceId), section, destination, activeTab }
}