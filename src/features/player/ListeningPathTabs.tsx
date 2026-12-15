import { GitFork, Headphones } from 'lucide-react'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useT } from '@/hooks/useT'
import type { ListeningMode } from '@/types/listening'

/**
 * "Normal path" vs "Interactive path" for episodes that have deeper episodes linked.
 * Normal: plain listening, no suggestions. Interactive: forks to deeper episodes appear on the progress bar.
 * Same ListeningMode as the branching engine ('free' | 'interactive'), so there is one mode in the app.
 */
export function ListeningPathTabs({ value, onChange }: { value: ListeningMode; onChange: (mode: ListeningMode) => void }) {
  const t = useT()
  return (
    <div className="space-y-1.5" data-testid="path-tabs">
      <div className="[&_legend]:sr-only">
        <SegmentedControl
          legend={t('path.legend')}
          options={[
            { value: 'free', label: t('path.normal'), icon: <Headphones aria-hidden="true" /> },
            { value: 'interactive', label: t('path.interactive'), icon: <GitFork aria-hidden="true" /> },
          ]}
          value={value}
          onChange={onChange}
        />
      </div>
      <p className="text-caption text-ink-muted">{t(value === 'interactive' ? 'path.interactive.hint' : 'path.normal.hint')}</p>
    </div>
  )
}
