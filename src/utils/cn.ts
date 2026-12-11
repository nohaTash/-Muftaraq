/** Joins class names, skipping false/undefined: cn('a', isOn && 'b') → 'a b'. */
export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ')
}
