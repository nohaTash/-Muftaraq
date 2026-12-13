import openKnowledge from '@/assets/editorial/open-knowledge.webp'
import learning from '@/assets/editorial/learning.webp'
import memory from '@/assets/editorial/memory.webp'
import futureWork from '@/assets/editorial/future-work.webp'
import city from '@/assets/editorial/city.webp'
import mediaHistory from '@/assets/editorial/media-history.webp'
import printDigital from '@/assets/editorial/print-digital.webp'
import journeys from '@/assets/editorial/journeys.webp'

/** Art direction is keyed by stable catalog identity, independent of language or sorting. */
export const editorialArtwork: Readonly<Partial<Record<string, string>>> = {
  'CC-WMEG-02': openKnowledge,
  'EP-001': learning,
  'EP-002': memory,
  'EP-003': futureWork,
  'EP-004': city,
  'EP-005': mediaHistory,
  'EP-006': printDigital,
  'PRG-WMEG': openKnowledge,
  'PRG-AFAQ': learning,
  'PRG-TAHAWULAT': futureWork,
  'PRG-MEDIA-MEMORY': mediaHistory,
  learning,
  psychology: memory,
  'technology-ai': futureWork,
  business: city,
  media: mediaHistory,
  history: printDigital,
  knowledge: openKnowledge,
  journeys,
}
