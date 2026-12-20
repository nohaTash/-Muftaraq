import { create } from 'zustand'

export const useKnowledgeRevision = create<{ revision: number }>()(() => ({ revision: 0 }))

export function notifyKnowledgeChange() {
  useKnowledgeRevision.setState(({ revision }) => ({ revision: revision + 1 }))
}
