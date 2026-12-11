import type { Program } from '@/types/media'
import { cn } from '@/utils/cn'

/**
 * Decorative cover — there is no real artwork yet, so instead of stock images
 * each program gets its brand tone and a branching line (the product's motif).
 * Different contents of one program shift the fork, so covers aren't identical.
 */
const tones: Record<Program['tone'], { bg: string; line: string }> = {
  blue: { bg: 'from-brand-blue/30 to-brand-violet/15', line: 'var(--mf-brand-blue)' },
  violet: { bg: 'from-brand-violet/30 to-brand-rose/15', line: 'var(--mf-brand-violet)' },
  rose: { bg: 'from-brand-rose/30 to-brand-blue/15', line: 'var(--mf-brand-rose)' },
}

type ContentCoverProps = { tone: Program['tone']; seed: number; className?: string }

export function ContentCover({ tone, seed, className }: ContentCoverProps) {
  const t = tones[tone]
  const forkX = 30 + ((seed * 17) % 30) // 30..59
  const upY = 18 + ((seed * 11) % 14)
  return (
    <div
      aria-hidden="true"
      className={cn('relative overflow-hidden bg-elevated bg-gradient-to-br', t.bg, className)}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" fill="none">
        <path d={`M-2 64 H${forkX}`} stroke={t.line} strokeWidth="2.5" strokeLinecap="round" />
        <path d={`M${forkX} 64 C${forkX + 18} 64 ${forkX + 14} ${upY} ${forkX + 34} ${upY} H104`} stroke={t.line} strokeWidth="2.5" strokeLinecap="round" />
        <path
          d={`M${forkX} 64 C${forkX + 18} 64 ${forkX + 14} 82 ${forkX + 34} 82 H104`}
          stroke={t.line}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="1 6"
          opacity="0.7"
        />
        <circle cx={forkX} cy="64" r="4.5" fill="var(--mf-surface)" stroke={t.line} strokeWidth="2.5" />
      </svg>
    </div>
  )
}
