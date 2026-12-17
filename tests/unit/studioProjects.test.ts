import { promisify, withStore } from '@/services/db/database'
import { seedDemoStudioProjects, studioProjectRepository } from '@/services/repositories/studioProjectRepository'
import type { CreateStudioProject } from '@/types/studio'

const projectInput: CreateStudioProject = {
  title: '  Oral history series  ',
  description: '  A manually researched production.  ',
  priority: 'high',
  dueDate: '2027-01-30',
}

describe('Studio project repository', () => {
  beforeEach(async () => {
    await withStore('studioProjects', 'readwrite', (store) => promisify(store.clear()))
  })

  it('creates and updates production records, preserving workspace ownership', async () => {
    const project = await studioProjectRepository.create('WS-001', projectInput)

    expect(project.title).toBe('Oral history series')
    expect(project.description).toBe('A manually researched production.')
    expect(project.stage).toBe('idea')
    expect(await studioProjectRepository.list('WS-002')).toEqual([])

    await studioProjectRepository.update('WS-001', project.id, { stage: 'research', title: 'Oral histories' })
    const [updated] = await studioProjectRepository.list('WS-001')

    expect(updated.title).toBe('Oral histories')
    expect(updated.stage).toBe('research')
    expect(updated.dueDate).toBe('2027-01-30')
    expect(updated.updatedAt >= project.updatedAt).toBe(true)
  })

  it('rejects invalid titles, dates, priorities, and cross-workspace updates', async () => {
    await expect(studioProjectRepository.create('WS-001', { ...projectInput, title: '  ' })).rejects.toThrow(
      'Project title must be 1–120 characters',
    )
    await expect(
      studioProjectRepository.create('WS-001', { ...projectInput, dueDate: '30/01/2027' }),
    ).rejects.toThrow('valid YYYY-MM-DD')
    await expect(studioProjectRepository.create('WS-001', { ...projectInput, dueDate: '2027-02-30' })).rejects.toThrow(
      'valid YYYY-MM-DD',
    )
    await expect(
      studioProjectRepository.create('WS-001', { ...projectInput, priority: 'urgent' as CreateStudioProject['priority'] }),
    ).rejects.toThrow('Invalid project priority')

    const project = await studioProjectRepository.create('WS-001', projectInput)
    await expect(
      studioProjectRepository.update('WS-002', project.id, { stage: 'review' }),
    ).rejects.toThrow('Project not found in this workspace')
  })

  it('loads clearly separated demo records only into the explicit demo workspace', async () => {
    await expect(seedDemoStudioProjects('WS-001', 'ar')).rejects.toThrow('demo workspace')
    await expect(seedDemoStudioProjects('WS-DEMO', 'ar')).resolves.toBe(true)
    await expect(seedDemoStudioProjects('WS-DEMO', 'en')).resolves.toBe(false)

    expect(await studioProjectRepository.list('WS-DEMO')).toHaveLength(8)
    expect(await studioProjectRepository.list('WS-001')).toEqual([])
  })
})
