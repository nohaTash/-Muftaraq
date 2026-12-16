import { useCallback, useEffect, useState } from 'react'
import { seedDemoStudioProjects, studioProjectRepository } from '@/services/repositories/studioProjectRepository'
import type { Locale } from '@/locales/types'
import type { CreateStudioProject, StudioProject, UpdateStudioProject } from '@/types/studio'

export function useStudioProjects(workspaceId: string) {
  const [projects, setProjects] = useState<StudioProject[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      setProjects(await studioProjectRepository.list(workspaceId))
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [workspaceId])

  useEffect(() => {
    void reload()
  }, [reload])

  const create = async (input: CreateStudioProject) => {
    try {
      const project = await studioProjectRepository.create(workspaceId, input)
      await reload()
      return project
    } catch (cause) {
      setError(true)
      throw cause
    }
  }

  const update = async (id: string, changes: UpdateStudioProject) => {
    try {
      await studioProjectRepository.update(workspaceId, id, changes)
      await reload()
    } catch (cause) {
      setError(true)
      throw cause
    }
  }

  const loadDemo = async (locale: Locale) => {
    try {
      await seedDemoStudioProjects(workspaceId, locale)
      await reload()
    } catch (cause) {
      setError(true)
      throw cause
    }
  }

  return { projects, loading, error, reload, create, update, loadDemo }
}
