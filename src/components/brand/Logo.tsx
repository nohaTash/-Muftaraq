import { useT } from '@/hooks/useT'
import { cn } from '@/utils/cn'
import wordmarkUrl from '@/assets/brand/muftaraq-wordmark.png'
import markUrl from '@/assets/brand/muftaraq-mark.png'

/**
 * Original MUFTARAQ logo, extracted unchanged from the project presentation
 * (docs/spec/Solution_Presentation_AR.pdf). Only transparent margins were trimmed.
 *
 * - "mark": the app icon (its own pastel tile — readable on light and dark).
 * - "wordmark": the Arabic/Latin logotype. The original is dark grey, so on dark
 *   backgrounds we show the mark instead of recolouring the logo (see PROJECT_PROGRESS.md).
 */
type LogoProps = { variant: 'mark' | 'wordmark'; className?: string }

export function Logo({ variant, className }: LogoProps) {
  const t = useT()
  if (variant === 'mark') {
    return <img src={markUrl} alt={t('brand.name')} width={248} height={240} className={cn('h-9 w-auto', className)} />
  }
  return (
    <span translate="no" className="contents">
      <img
        src={wordmarkUrl}
        alt={t('brand.name')}
        width={609}
        height={255}
        className={cn('h-12 w-auto dark:hidden', className)}
      />
      <img
        src={markUrl}
        alt={t('brand.name')}
        width={248}
        height={240}
        className={cn('hidden h-12 w-auto dark:block', className)}
      />
    </span>
  )
}
