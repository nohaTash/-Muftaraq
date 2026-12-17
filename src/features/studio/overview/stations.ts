import type { TranslationKey } from '@/locales/types'
import type { ProductionStage } from '@/types/studio'

/**
 * The episode road: the nine production stages grouped into the seven stops a
 * creator thinks in (idea → research → brief → guests → recording → review → publish).
 * Counts on the home page are computed from saved projects only — nothing invented.
 */
export type StationId = 'idea' | 'research' | 'brief' | 'guests' | 'recording' | 'review' | 'publish'

export type Station = {
  id: StationId
  label: TranslationKey
  stages: ProductionStage[]
}

export const stations: Station[] = [
  { id: 'idea', label: 'studio.road.idea', stages: ['idea'] },
  { id: 'research', label: 'studio.road.research', stages: ['research'] },
  { id: 'brief', label: 'studio.road.brief', stages: ['script'] },
  { id: 'guests', label: 'studio.road.guests', stages: ['contributors'] },
  { id: 'recording', label: 'studio.road.recording', stages: ['recording', 'editing'] },
  { id: 'review', label: 'studio.road.review', stages: ['review'] },
  { id: 'publish', label: 'studio.road.publish', stages: ['publishing', 'distribution'] },
]

export function stationIndexOf(stage: ProductionStage) {
  return stations.findIndex((station) => station.stages.includes(stage))
}
