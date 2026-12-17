import type { TranslationKey } from '@/locales/types'
import type { ProductionStage } from '@/types/studio'

export const productionStageLabels: Record<ProductionStage, TranslationKey> = {
  idea: 'studio.production.stage.idea',
  research: 'studio.production.stage.research',
  script: 'studio.production.stage.script',
  contributors: 'studio.production.stage.contributors',
  recording: 'studio.production.stage.recording',
  editing: 'studio.production.stage.editing',
  review: 'studio.production.stage.review',
  publishing: 'studio.production.stage.publishing',
  distribution: 'studio.production.stage.distribution',
}
