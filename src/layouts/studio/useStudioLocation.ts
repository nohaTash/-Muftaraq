import { useLocation, useParams } from 'react-router'
import { findWorkspace } from '@/data/seed/workspaces'
import { studioNav } from '@/routes/navigation'
import type { StudioSection } from '@/routes/paths'

/** Reads which workspace + section the Studio URL points to. */
export function useStudioLocation() {
  const { workspaceId } = useParams()
  const { pathname } = useLocation()
  const segment = pathname.split('/')[3]
  const section: StudioSection = studioNav.find((n) => n.section === segment)?.section ?? 'overview'
  return { workspaceId: workspaceId ?? '', workspace: findWorkspace(workspaceId), section }
}
