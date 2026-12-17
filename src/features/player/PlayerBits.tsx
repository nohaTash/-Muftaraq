import { useId } from 'react'
import { ChevronDown, ExternalLink, FileAudio } from 'lucide-react'
import { useLocalized } from '@/hooks/useLocalized'
import type { Content, MediaLicense } from '@/types/media'
import { useT } from '@/hooks/useT'
import type { TranslationKey } from '@/locales/types'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { cn } from '@/utils/cn'
import { FREE_DAILY_ALLOWANCE_MS, formatClock, remainingAllowanceMs } from './listeningMath'
import { usePlayer } from './playerStore'

/** The content currently loaded in the global player, or undefined. */
export function useCurrentContent() {
  const contentId = usePlayer((s) => s.contentId)
  return catalogRepository.getContent(contentId ?? undefined)
}

/** One message for the states that need explaining (spec: distinct messages + recovery). */
export function PlayerStatusNote({ className }: { className?: string }) {
  const t = useT()
  const transport = usePlayer((s) => s.transport)
  const reason = usePlayer((s) => s.pauseReason)
  const branch = usePlayer((s) => s.branch)

  let key: TranslationKey | null = null
  let tone: 'neutral' | 'warning' | 'error' = 'neutral'
  if (branch.unavailable) [key, tone] = ['branch.unavailable', 'error']
  else if (branch.pathCompleted) key = 'branch.finished'
  else if (transport === 'error') [key, tone] = ['player.state.error', 'error']
  else if (transport === 'ended') key = 'player.state.ended'
  else if (transport === 'buffering') key = 'player.state.buffering'
  else if (reason === 'quota') [key, tone] = ['player.state.quota', 'warning']
  else if (reason === 'context-switch' && transport === 'paused') key = 'player.state.contextSwitch'
  else if (reason === 'segment-end' && transport === 'paused') key = 'player.state.segmentEnd'
  if (!key) return null

  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'rounded-sm px-3 py-2 text-small',
        tone === 'error' && 'bg-error/10 text-error-ink',
        tone === 'warning' && 'bg-warning/12 text-warning-ink',
        tone === 'neutral' && 'bg-elevated text-ink-muted',
        className,
      )}
    >
      {t(key)}
    </p>
  )
}

/** Remaining free listening today, as a thin meter. */
export function BalanceMeter({ className, editorial = false }: { className?: string; editorial?: boolean }) {
  const t = useT()
  const used = usePlayer((s) => s.usedTodayMs)
  const unavailable = usePlayer((s) => s.balanceUnavailable)
  if (used === null) {
    return <p role="status" className={cn('text-small text-ink-muted', className)}>{t(unavailable ? 'player.balance.unavailable' : 'state.loading')}</p>
  }
  const left = remainingAllowanceMs(used)
  const pct = (left / FREE_DAILY_ALLOWANCE_MS) * 100
  const time = formatClock(Math.ceil(left / 1000) * 1000)
  const state = unavailable ? 'player.balance.unavailable' : left === 0 ? 'player.state.quota' : pct < 15 ? 'player.balance.low' : null
  return (
    <div className={className}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-small">
        <span className="font-medium text-ink-muted">{t('player.balance')}</span>
        <bdi className={cn('font-semibold text-ink tabular-nums', editorial && 'text-h3')}>{time}</bdi>
      </div>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-elevated"
        role="meter"
        aria-label={t('player.balance')}
        aria-valuemin={0}
        aria-valuemax={FREE_DAILY_ALLOWANCE_MS / 1000}
        aria-valuenow={Math.ceil(left / 1000)}
        aria-valuetext={time}
      >
        <div className={cn('h-full rounded-full', pct < 15 ? 'bg-warning' : editorial ? 'bg-accent' : 'bg-success')} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-caption text-ink-muted">{t('player.balance.plan')}</p>
      {editorial && state ? <p role="status" className="mt-2 text-small text-warning-ink">{t(state)}</p> : null}
    </div>
  )
}

/**
 * Source Reference (مرجع المصدر) for licensed audio. Creative Commons attribution:
 * title, author, source link, licence link, and the changes we made.
 */
export function SourceAttribution({ license, className }: { license: MediaLicense; className?: string }) {
  const t = useT()
  const pick = useLocalized()
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className={cn('rounded-md border border-line bg-surface p-4', className)}>
      <h2 id={headingId} className="flex items-center gap-2 text-small font-semibold text-ink">
        <FileAudio className="size-4 text-ink-muted" aria-hidden="true" />
        {t('source.title')}
      </h2>
      <dl className="mt-3 grid gap-x-4 gap-y-2 text-small [overflow-wrap:anywhere] md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <dt className="text-ink-muted">{t('source.originalTitle')}</dt>
        <dd className="min-w-0 text-ink" dir="auto">{license.sourceTitle}</dd>
        <dt className="text-ink-muted">{t('source.author')}</dt>
        <dd className="text-ink">{pick(license.author)}</dd>
        <dt className="text-ink-muted">{t('source.license')}</dt>
        <dd>
          {license.url ? (
            <a href={license.url} target="_blank" rel="noreferrer license" className="text-accent-ink underline underline-offset-2">
              {license.name}
            </a>
          ) : <span className="text-warning-ink">{license.name}</span>}
        </dd>
        <dt className="text-ink-muted">{t('source.changes')}</dt>
        <dd className="text-ink">{pick(license.changes)}</dd>
      </dl>
      {license.sourceUrl ? (
        <a
          href={license.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-small text-accent-ink underline underline-offset-2"
        >
          {t('source.open')}
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
      ) : null}
    </section>
  )
}

/** Compact daily balance for the player header (the full meter lives on Home). */
export function BalanceChip({ className }: { className?: string }) {
  const t = useT()
  const used = usePlayer((s) => s.usedTodayMs)
  if (used === null) return null
  const left = remainingAllowanceMs(used)
  const pct = (left / FREE_DAILY_ALLOWANCE_MS) * 100
  const time = formatClock(Math.ceil(left / 1000) * 1000)
  return (
    <div
      role="meter"
      aria-label={t('player.balance')}
      aria-valuemin={0}
      aria-valuemax={FREE_DAILY_ALLOWANCE_MS / 1000}
      aria-valuenow={Math.ceil(left / 1000)}
      aria-valuetext={time}
      title={t('player.balance.plan')}
      className={cn('inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5', className)}
    >
      <span className="relative size-4 shrink-0 rounded-full" aria-hidden="true"
        style={{ background: `conic-gradient(var(${pct < 15 ? '--mf-warning' : '--mf-success'}) ${pct}%, var(--mf-elevated) 0)` }} />
      <span className="text-caption text-ink-muted">{t('player.balance')}</span>
      <bdi dir="ltr" className={cn('text-small font-semibold tabular-nums', pct < 15 ? 'text-warning-ink' : 'text-ink')}>{time}</bdi>
    </div>
  )
}

/** The episode's source and licence, folded into one line under the media in the player. */
export function SourceDetails({ content }: { content: Content }) {
  const t = useT()
  const license = content.audio?.license
  if (!license) return null
  return (
    <details className="group rounded-md border border-line bg-surface">
      <summary className="pressable flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-small text-ink-muted hover:text-ink [&::-webkit-details-marker]:hidden">
        <ChevronDown className="size-4 shrink-0 transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
        {t('k.source.show')}
      </summary>
      <SourceAttribution license={license} className="rounded-none border-0 border-t border-line" />
    </details>
  )
}
