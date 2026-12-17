export const productionStages = [
  'idea',
  'research',
  'script',
  'contributors',
  'recording',
  'editing',
  'review',
  'publishing',
  'distribution',
] as const

export type ProductionStage = (typeof productionStages)[number]
export type ProjectPriority = 'low' | 'normal' | 'high'

export interface StudioProject {
  id: string
  workspaceId: string
  opportunityId?: string
  title: string
  description: string
  stage: ProductionStage
  priority: ProjectPriority
  dueDate: string | null
  createdAt: string
  updatedAt: string
}

export interface CreateStudioProject {
  opportunityId?: string
  title: string
  description: string
  priority: ProjectPriority
  dueDate: string | null
}

export type UpdateStudioProject = Partial<Omit<CreateStudioProject, 'opportunityId'>> & {
  stage?: ProductionStage
}
