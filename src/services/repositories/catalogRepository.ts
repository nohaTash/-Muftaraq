import { seedCategories, seedContents, seedPrograms } from '@/data/seed/catalog'

/**
 * Read access to programs and content. For now it serves the validated seed
 * module directly; when Studio editing/publishing arrives (Phase 06–07) the
 * catalog moves into IndexedDB behind this same interface, so screens won't change.
 */
const contentById = new Map(seedContents.map((c) => [c.id, c]))
const programById = new Map(seedPrograms.map((p) => [p.id, p]))
const categoryById = new Map(seedCategories.map((c) => [c.id, c]))

export function normalizeCatalogQuery(value: string) {
  return value.toLowerCase().normalize('NFKD').replace(/[\p{M}ـ]/gu, '').trim()
}

export const catalogRepository = {
  listContents: () => seedContents,
  getContent: (id: string | undefined) => (id ? contentById.get(id) : undefined),
  listPrograms: () => seedPrograms,
  getProgram: (id: string) => programById.get(id),
  listCategories: () => seedCategories,
  getCategory: (id: string) => categoryById.get(id),
  searchContents(query: string, categoryId: string | null = null) {
    const term = normalizeCatalogQuery(query)
    return seedContents.filter((content) => {
      const program = programById.get(content.programId)
      if (categoryId && !program?.categoryIds.includes(categoryId)) return false
      const fields = [content.title, content.description, program?.title]
      return !term || fields.some((field) => field && [field.ar, field.en].some((text) => normalizeCatalogQuery(text).includes(term)))
    })
  },
}
