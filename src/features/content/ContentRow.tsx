import { Link, useLocation } from 'react-router'
import { useLocalized } from '@/hooks/useLocalized'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { paths } from '@/routes/paths'
import type { Content } from '@/types/media'
import { ContentMeta, ContentPlayButton } from './ContentActions'
import { ContentCover } from './ContentCover'

/** Compact detail row. A rank is supplied only when the data source has a real ranking. */
export function ContentRow({ content, rank, showProgram = true }: { content: Content; rank?: number; showProgram?: boolean }) {
  const pick = useLocalized()
  const location = useLocation()
  const state = location.pathname === paths.app.home ? { homeReturn: location.pathname + location.search + location.hash } : undefined
  const program = catalogRepository.getProgram(content.programId)

  return (
    <li className="group relative flex min-h-16 items-center gap-3 py-2.5">
      {rank !== undefined ? <bdi className="w-7 text-h4 text-ink-muted">{rank}</bdi> : null}
      <ContentCover artworkId={content.id} tone={program?.tone} className="size-12 shrink-0 rounded-sm" />
      <div className="min-w-0 flex-1">
        <Link to={paths.app.content(content.id)} state={state} className="block text-body font-semibold text-ink after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4">
          {pick(content.title)}
        </Link>
        {showProgram && program ? <p className="text-caption text-accent-ink">{pick(program.title)}</p> : null}
        <ContentMeta content={content} />
      </div>
      <ContentPlayButton content={content} appearance="icon" />
    </li>
  )
}
