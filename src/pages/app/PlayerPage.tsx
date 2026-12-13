import { Link } from 'react-router'
import { ArrowLeft, ArrowRight, Headphones, RotateCcw, RotateCw } from 'lucide-react'
import { StateView } from '@/components/feedback/StateView'
import { ButtonLink } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { activeClip, getBranchGraph } from '@/features/branching/branchingEngine'
import { DeferredExploration } from '@/features/branching/DeferredExploration'
import { ContentCover } from '@/features/content/ContentCover'
import { audioEngine } from '@/features/player/audioEngine'
import { PLAYBACK_RATES } from '@/features/player/listeningMath'
import { BalanceMeter, PlayerStatusNote, useCurrentContent } from '@/features/player/PlayerBits'
import { CurrentPath, InteractiveDecision, PlayerModeSelector } from '@/features/player/PlayerBranching'
import { PlayerContext, SegmentList } from '@/features/player/PlayerContext'
import { PlayPauseButton } from '@/features/player/PlayPauseButton'
import { usePlayer } from '@/features/player/playerStore'
import { Timeline } from '@/features/player/Timeline'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'
import type { Content } from '@/types/media'

export default function PlayerPage() {
  const t = useT()
  const content = useCurrentContent()
  if (!content) {
    return <StateView headingLevel="h1" icon={<Headphones />} title={t('player.empty.title')}
      body={t('player.empty.body')} action={<ButtonLink to={paths.app.home}>{t('nav.app.home')}</ButtonLink>} />
  }
  return <LoadedPlayer key={content.versionId} content={content} />
}

function LoadedPlayer({ content }: { content: Content }) {
  const t = useT()
  const pick = useLocalized()
  const rtl = usePreferences((s) => s.locale) === 'ar'
  const rate = usePlayer((s) => s.rate)
  const branch = usePlayer((s) => s.branch)
  const program = catalogRepository.getProgram(content.programId)
  const BackIcon = rtl ? ArrowRight : ArrowLeft
  const graph = getBranchGraph(content)
  const current = activeClip(graph, branch.active)
  const locked = Boolean(branch.pending || branch.pathCompleted)

  return (
    <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] lg:gap-10">
      <section aria-labelledby="player-title" className="mx-auto w-full min-w-0 max-w-xl lg:max-w-none">
        <header className="mb-4 flex flex-wrap items-center gap-2 border-b border-line pb-2">
          <Link to={paths.app.content(content.id)} aria-label={t('common.back')} className="pressable inline-flex size-11 shrink-0 items-center justify-center rounded-sm text-accent-ink hover:bg-elevated">
            <BackIcon className="size-5" aria-hidden="true" />
          </Link>
          <p className="min-w-0 text-small text-ink-muted">{t('player.nowPlaying')}{program ? <> · {pick(program.title)}</> : null}</p>
          {graph ? <a href="#player-path" className="ms-auto inline-flex min-h-11 items-center text-small text-accent-ink underline">{t('branch.path')}</a> : null}
        </header>

        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center sm:gap-6">
          <ContentCover tone={program?.tone} artworkId={content.id} priority className="aspect-[5/4] w-full rounded-xl" />
          <div className="min-w-0">
            <p className="text-small font-medium text-accent-ink">{t(`content.type.${content.type}`)}</p>
            <h1 id="player-title" className="mt-1 text-h1 text-balance text-ink [overflow-wrap:anywhere]">{pick(content.title)}</h1>
            {content.creator ? <p className="mt-2 text-small text-ink-muted">{pick(content.creator)}</p> : null}
            <div className="mt-3"><PlayerModeSelector graph={graph} /></div>
          </div>
        </div>

        <div className="mt-5"><InteractiveDecision graph={graph} /></div>

        <div className="mt-5 border-y border-line py-3">
          <Timeline key={current?.clip.id ?? 'original'} segments={content.segments} graph={graph} clip={current?.clip} />
          <div className="mt-2 flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            <IconButton label={t('player.skipBack')} icon={<RotateCcw aria-hidden="true" />} disabled={locked} onClick={() => audioEngine.skip(-1)} className="size-12" />
            <PlayPauseButton size="lg" />
            <IconButton label={t('player.skipForward')} icon={<RotateCw aria-hidden="true" />} disabled={locked} onClick={() => audioEngine.skip(1)} className="size-12" />
          </div>
          <PlayerStatusNote className="mt-4" />
        </div>

        <div className="mt-5">
          <SegmentedControl<string> legend={t('player.speed')} value={String(rate)} onChange={(value) => audioEngine.setRate(Number(value))}
            options={PLAYBACK_RATES.map((value) => ({ value: String(value), label: `⁦${value}×⁩` }))} />
        </div>
      </section>

      <aside className="flex min-w-0 flex-col gap-6">
        <PlayerContext content={content} current={current} />
        {graph ? <CurrentPath graph={graph} content={content} /> : null}
        {!current ? <SegmentList content={content} /> : null}
        <div className="rounded-lg border border-line bg-surface p-4"><BalanceMeter /></div>
        {graph ? <DeferredExploration contentId={content.id} /> : null}
      </aside>
    </div>
  )
}
