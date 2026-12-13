import { Link } from 'react-router'
import { formatMinutes, useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { usePreferences } from '@/stores/preferencesStore'
import type { Bilingual } from '@/types/media'
import { ContentCover } from './ContentCover'

/** A display projection of an available journey, provided by its owning module. */
export interface JourneyPreview {
  id: string
  to: string
  title: Bilingual
  topic: Bilingual
  description: Bilingual
  durationMs: number
  stationCount?: number
}

export function JourneyCard({ journey, relationship }: { journey: JourneyPreview; relationship?: Bilingual }) {
  const t = useT()
  const pick = useLocalized()
  const locale = usePreferences((s) => s.locale)
  return (
    <article className="relative grid grid-cols-[5rem_minmax(0,1fr)] items-start gap-4 rounded-md bg-surface p-3">
      <ContentCover artworkId={journey.id} className="aspect-square rounded-sm" />
      <div>
        <p className="text-caption text-accent-ink">{pick(journey.topic)}</p>
        <h3 className="mt-1 text-h4 text-ink"><Link to={journey.to} className="after:absolute after:inset-0 hover:underline">{pick(journey.title)}</Link></h3>
        <p className="mt-1 text-small text-ink-muted">{pick(journey.description)}</p>
        {relationship ? <p className="mt-1 text-caption text-ink-muted">{pick(relationship)}</p> : null}
        <p className="mt-2 text-caption text-ink-muted">
          {formatMinutes(journey.durationMs, locale)}
          {journey.stationCount !== undefined ? ` · ${t('home.journeyStations')} ${new Intl.NumberFormat(locale).format(journey.stationCount)}` : null}
        </p>
      </div>
    </article>
  )
}
