import { useCallback, useEffect, useState } from 'react'
import { studioMediaRepository } from '@/services/repositories/studioMediaRepository'
import type { StudioMediaAsset, StudioMediaInput } from '@/types/studioMedia'

export function useStudioMediaAssets(workspaceId: string) {
  const [assets, setAssets] = useState<StudioMediaAsset[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      setAssets(await studioMediaRepository.list(workspaceId))
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [workspaceId])

  useEffect(() => {
    void reload()
  }, [reload])

  const create = async (input: StudioMediaInput) => {
    setError(false)
    try {
      await studioMediaRepository.create(workspaceId, input)
      await reload()
    } catch (cause) {
      setError(true)
      throw cause
    }
  }

  const update = async (id: string, input: StudioMediaInput) => {
    setError(false)
    try {
      await studioMediaRepository.update(workspaceId, id, input)
      await reload()
    } catch (cause) {
      setError(true)
      throw cause
    }
  }

  const remove = async (id: string) => {
    setError(false)
    try {
      await studioMediaRepository.remove(workspaceId, id)
      await reload()
    } catch (cause) {
      setError(true)
      throw cause
    }
  }

  return { assets, loading, error, reload, create, update, remove }
}
