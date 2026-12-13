import { useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, ExternalLink, Headphones, Link2, ScrollText } from 'lucide-react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { getBranchGraph } from '@/features/branching/branchingEngine'
import { ContentCover } from '@/features/content/ContentCover'
import { formatClock } from '@/features/player/listeningMath'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'
import { canPlayContent, type Content, type Program } from '@/types/media'
import { formatPublicationDate } from './detailsData'

export function ContentContext({ content, returnTo }: { content: Content; returnTo: string }) {
  const t = useT()
  const locale = usePreferences((s) => s.locale)
  const Arrow = locale === 'ar' ? ArrowRight : ArrowLeft
  const [copy, setCopy] = useState<'copied' | 'failed'>()
  const publicDetails = content.origin === 'real' && canPlayContent(content)
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(new URL(paths.app.content(content.id), window.location.origin).href)
      setCopy('copied')
    } catch {
      setCopy('failed')
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line pb-2">
      <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-2">
        <ButtonLink to={returnTo} variant="ghost" className="max-w-full ps-1 pe-2 whitespace-normal! text-accent-ink">
          <Arrow aria-hidden="true" /><span className="min-w-0 [overflow-wrap:anywhere]">{t('details.backHome')}</span>
        </ButtonLink>
        <span aria-hidden="true" className="text-ink-muted">/</span>
        <span className="text-small text-ink-muted">{t('details.context')}</span>
      </div>
      {content.audio ? (
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-2">
          <a href={content.audio.license.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-sm px-2 text-small text-accent-ink hover:underline">
            {t('details.openSource')}<ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
          {publicDetails ? <Button variant="ghost" className="max-w-full px-2 whitespace-normal!" onClick={() => void copyLink()}><Link2 aria-hidden="true" /><span className="min-w-0 [overflow-wrap:anywhere]">{t('details.copyLink')}</span></Button> : null}
        </div>
      ) : null}
      {copy ? <p role="status" className="w-full text-small text-ink-muted">{t(copy === 'copied' ? 'details.linkCopied' : 'details.copyUnavailable')}</p> : null}
    </div>
  )
}

export function ContentDetailsHero({ content, program, children }: { content: Content; program?: Program; children: ReactNode }) {
  const t = useT()
  const pick = useLocalized()
  return (
    <header className="grid overflow-hidden rounded-lg border border-line bg-surface md:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)]">
      <ContentCover artworkId={content.id} tone={program?.tone} priority className="aspect-[16/10] w-full md:aspect-auto md:min-h-80 lg:min-h-96" />
      <div className="flex min-w-0 flex-col justify-center p-5 sm:p-7 lg:p-9">
        <p className="flex flex-wrap items-baseline gap-x-2 text-small font-medium text-accent-ink">
          {program ? <><span>{pick(program.title)}</span><span aria-hidden="true">·</span></> : null}
          <span>{t(`content.type.${content.type}`)}</span>
        </p>
        <h1 className="mt-2 text-h1 text-balance text-ink [overflow-wrap:anywhere] lg:text-display">{pick(content.title)}</h1>
        <p className="mt-3 line-clamp-3 max-w-[50ch] text-body-lg text-ink-muted">{pick(content.description)}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {canPlayContent(content) ? <span className="inline-flex max-w-full items-center gap-2 rounded-md bg-accent-soft px-3 py-1.5 text-small font-medium text-accent-ink"><Headphones className="size-4 shrink-0" aria-hidden="true" /><span className="min-w-0 [overflow-wrap:anywhere]">{t('details.audioAvailable')} <span aria-hidden="true">·</span> {t('player.mode.free')}</span></span> : null}
          {getBranchGraph(content) ? <span className="rounded-md bg-accent-soft px-3 py-1.5 text-small text-accent-ink">{t('player.mode.interactive')}</span> : null}
          {content.text ? <span className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1.5 text-small font-medium text-accent-ink"><ScrollText className="size-4" aria-hidden="true" />{t('details.readable')}</span> : null}
        </div>
        {children}
        <ContentMetadata content={content} />
      </div>
    </header>
  )
}

function ContentMetadata({ content }: { content: Content }) {
  const t = useT()
  const pick = useLocalized()
  const locale = usePreferences((s) => s.locale)
  const language = displayLanguage(content.language, locale)
  const publishedDate = formatPublicationDate(content.platformPublishedAt, locale)
  const originalDate = formatPublicationDate(content.originalPublishedAt, locale)
  return (
    <dl className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-x-4 gap-y-3 border-t border-line pt-4 text-small">
      {language ? <MetadataItem label={t('details.language')}>{language}</MetadataItem> : null}
      {content.audio ? <MetadataItem label={t('details.originalDuration')}><bdi className="tabular-nums">{formatClock(content.audio.durationMs)}</bdi></MetadataItem> : null}
      {content.creator ? <MetadataItem label={t('details.creator')}>{pick(content.creator)}</MetadataItem> : null}
      {content.speaker ? <MetadataItem label={t('details.speaker')}>{pick(content.speaker)}</MetadataItem> : null}
      {originalDate ? <MetadataItem label={t('details.originalDate')}><time dateTime={content.originalPublishedAt}>{originalDate}</time></MetadataItem> : null}
      {publishedDate ? <MetadataItem label={t('details.platformDate')}><time dateTime={content.platformPublishedAt}>{publishedDate}</time></MetadataItem> : null}
      {content.audio ? <MetadataItem label={t('source.license')}><bdi>{content.audio.license.name}</bdi></MetadataItem> : null}
      {content.origin === 'fictional' ? <MetadataItem label={t('details.recordStatus')}>{t('content.fictional')}</MetadataItem> : null}
    </dl>
  )
}

function MetadataItem({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0"><dt className="text-caption text-ink-muted">{label}</dt><dd className="mt-0.5 font-medium text-ink [overflow-wrap:anywhere]">{children}</dd></div>
}

function displayLanguage(tag: string | undefined, locale: string) {
  if (!tag) return undefined
  try {
    return new Intl.DisplayNames([locale], { type: 'language', fallback: 'none' }).of(tag)
  } catch {
    return undefined
  }
}
