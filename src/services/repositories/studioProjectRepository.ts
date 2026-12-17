import { promisify, withStore } from '@/services/db/database'
import { DEMO_WORKSPACE_ID, demoProductionProjects } from '@/data/seed/studioDemo'
import type {
  CreateStudioProject,
  StudioProject,
  UpdateStudioProject,
} from '@/types/studio'
import type { Locale } from '@/locales/types'
import { productionStages } from '@/types/studio'

const priorities = ['low', 'normal', 'high'] as const

export interface StudioProjectRepository {
  list(workspaceId: string): Promise<StudioProject[]>
  create(workspaceId: string, input: CreateStudioProject): Promise<StudioProject>
  update(workspaceId: string, id: string, changes: UpdateStudioProject): Promise<StudioProject>
}

function validateInput(input: CreateStudioProject) {
  if (!input.title.trim() || input.title.trim().length > 120) {
    throw new Error('Project title must be 1–120 characters')
  }
  if (input.description.length > 2000) throw new Error('Project description must not exceed 2000 characters')
  if (!priorities.includes(input.priority)) throw new Error('Invalid project priority')
  if (input.dueDate && !isValidDate(input.dueDate)) {
    throw new Error('Project due date must be a valid YYYY-MM-DD date')
  }
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export const studioProjectRepository: StudioProjectRepository = {
  list: async (workspaceId) => {
    if (!workspaceId.trim()) throw new Error('Workspace ID is required')
    return withStore('studioProjects', 'readonly', async (store) => {
      const projects = await promisify(store.index('byWorkspace').getAll(workspaceId) as IDBRequest<StudioProject[]>)
      return projects.toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    })
  },

  create: async (workspaceId, input) => {
    validateInput(input)
    if (!workspaceId.trim()) throw new Error('Workspace ID is required')
    const now = new Date().toISOString()
    const project: StudioProject = {
      ...input,
      title: input.title.trim(),
      description: input.description.trim(),
      id: crypto.randomUUID(),
      workspaceId,
      stage: 'idea',
      createdAt: now,
      updatedAt: now,
    }
    if (input.opportunityId && workspaceId !== DEMO_WORKSPACE_ID) {
      throw new Error('Demo opportunities require the demo workspace')
    }
    return withStore('studioProjects', 'readwrite', async (store) => {
      if (input.opportunityId) {
        const projects = await promisify(store.index('byWorkspace').getAll(workspaceId) as IDBRequest<StudioProject[]>)
        const existing = projects.find(item => item.opportunityId === input.opportunityId)
        if (existing) return existing
      }
      await promisify(store.add(project))
      return project
    })
  },

  update: async (workspaceId, id, changes) => {
    if (changes.title !== undefined && (!changes.title.trim() || changes.title.trim().length > 120)) {
      throw new Error('Project title must be 1–120 characters')
    }
    if (changes.description !== undefined && changes.description.length > 2000) {
      throw new Error('Project description must not exceed 2000 characters')
    }
    if (changes.priority !== undefined && !priorities.includes(changes.priority)) {
      throw new Error('Invalid project priority')
    }
    if (changes.stage !== undefined && !productionStages.includes(changes.stage)) {
      throw new Error('Invalid production stage')
    }
    if (changes.dueDate && !isValidDate(changes.dueDate)) {
      throw new Error('Project due date must be a valid YYYY-MM-DD date')
    }
    return withStore('studioProjects', 'readwrite', async (store) => {
      const existing = await promisify(store.get(id) as IDBRequest<StudioProject | undefined>)
      if (!existing || existing.workspaceId !== workspaceId) throw new Error('Project not found in this workspace')
      const updated: StudioProject = {
        ...existing,
        ...changes,
        title: changes.title?.trim() ?? existing.title,
        description: changes.description?.trim() ?? existing.description,
        updatedAt: new Date().toISOString(),
      }
      await promisify(store.put(updated))
      return updated
    })
  },
}

export async function seedDemoStudioProjects(workspaceId: string, locale: Locale) {
  if (workspaceId !== DEMO_WORKSPACE_ID) throw new Error('Sample data can only be loaded into the demo workspace')
  return withStore('studioProjects', 'readwrite', async (store) => {
    const index = store.index('byWorkspace')
    const existing = await promisify(index.getAll(workspaceId) as IDBRequest<StudioProject[]>)
    if (existing.some(project => !project.opportunityId)) return false

    const now = Date.now()
    const records = demoProductionProjects.map((sample): StudioProject => {
      const updatedAt = new Date(now - sample.updatedDaysAgo * 86_400_000).toISOString()
      const dueDate = sample.dueDaysFromNow === null
        ? null
        : new Date(now + sample.dueDaysFromNow * 86_400_000).toISOString().slice(0, 10)
      return {
        id: sample.id,
        workspaceId,
        title: sample.title[locale],
        description: sample.description[locale],
        stage: sample.stage,
        priority: sample.priority,
        dueDate,
        createdAt: updatedAt,
        updatedAt,
      }
    })
    await Promise.all(records.map((record) => promisify(store.add(record))))
    return true
  })
}
