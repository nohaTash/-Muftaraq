import { useId, useState } from 'react'
import type { Program } from '@/types/media'
import { cn } from '@/utils/cn'
import { editorialArtwork } from './editorialArtwork'

const palettes: Record<Program['tone'], [string, string, string]> = {
  blue: ['#101C3A', '#5285FF', '#B6D5FF'],
  violet: ['#23143E', '#8961F5', '#E2C9FF'],
  rose: ['#35172F', '#D85DB1', '#FFD2E6'],
}

interface ContentCoverProps {
  artworkId: string
  tone?: Program['tone']
  className?: string
  priority?: boolean
}

/** Decorative local artwork with a stable procedural fallback for new or unavailable assets. */
export function ContentCover({ artworkId, tone = 'blue', className, priority = false }: ContentCoverProps) {
  const artwork = editorialArtwork[artworkId]
  const [unavailableArtwork, setUnavailableArtwork] = useState<string>()
  return (
    <div aria-hidden="true" className={cn('relative overflow-hidden bg-elevated', className)}>
      {artwork && unavailableArtwork !== artwork ? (
        <img
          alt=""
          src={artwork}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          decoding="async"
          onError={() => setUnavailableArtwork(artwork)}
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <ProceduralCover artworkId={artworkId} tone={tone} />
      )}
    </div>
  )
}

function ProceduralCover({ artworkId, tone }: { artworkId: string; tone: Program['tone'] }) {
  const id = useId()
  const [base, mid, light] = palettes[tone]
  const n = [...artworkId].reduce((hash, letter) => (hash * 31 + letter.charCodeAt(0)) >>> 0, 0)
  const angle = (n * 37) % 180
  return (
      <svg viewBox="0 0 240 240" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <defs>
          <radialGradient id={id + '-bg'} cx="68%" cy="24%" r="85%">
            <stop stopColor={mid} stopOpacity=".65" />
            <stop offset="1" stopColor={base} />
          </radialGradient>
          <linearGradient id={id + '-form'} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop stopColor={light} />
            <stop offset=".48" stopColor={mid} />
            <stop offset="1" stopColor={base} />
          </linearGradient>
        </defs>
        <rect width="240" height="240" fill={base} />
        <rect width="240" height="240" fill={`url(#${id}-bg)`} />
        <g transform={`rotate(${angle} 120 120)`}>
          {n % 3 === 0 ? (
            Array.from({ length: 7 }, (_, i) => <ellipse key={i} cx="120" cy={66 + i * 18} rx={68 - i * 3} ry="30" fill={`url(#${id}-form)`} stroke={light} strokeOpacity=".35" />)
          ) : n % 3 === 1 ? (
            Array.from({ length: 5 }, (_, i) => <circle key={i} cx={75 + (i % 2) * 78} cy={45 + i * 36} r={35 - i * 3} fill={`url(#${id}-form)`} stroke={light} strokeOpacity=".45" />)
          ) : (
            Array.from({ length: 6 }, (_, i) => <rect key={i} x={49 + i * 11} y={44 + i * 9} width="90" height="135" rx="24" transform={`rotate(${i * 13} 120 120)`} fill={`url(#${id}-form)`} stroke={light} strokeOpacity=".3" />)
          )}
        </g>
        <circle cx="120" cy="120" r="103" fill="none" stroke={light} strokeOpacity=".18" />
        <path d="M18 210H58 M182 30H222" stroke={light} strokeOpacity=".65" strokeWidth="1.5" />
      </svg>
  )
}
