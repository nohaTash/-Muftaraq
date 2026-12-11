import { seedCategories, seedContents, seedPrograms } from '@/data/seed/catalog'

/**
 * Read access to programs and content. For now it serves the validated seed
 * module directly; when Studio editing/publishing arrives (Phase 06–07) the
 * catalog moves into IndexedDB behind this same interface, so screens won't change.
 */
const contentById = new Map(seedContents.map((c) => [c.id, c]))
const programById = new Map(seedPrograms.map((p) => [p.id, p]))
const categoryById = new Map(seedCategories.map((c) => [c.id, c]))

export const catalogRepository = {
  listContents: () => seedContents,
  getContent: (id: string | undefined) => (id ? contentById.get(id) : undefined),
  listPrograms: () => seedPrograms,
  getProgram: (id: string) => programById.get(id),
  getCategory: (id: string) => categoryById.get(id),
}
