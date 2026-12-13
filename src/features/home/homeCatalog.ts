import type { Content } from '@/types/media'

/** Only platform publication metadata participates. Source and archive dates are unrelated. */
export function recentlyPublished(contents: readonly Content[]) {
  return contents.flatMap((content) => {
    const date = content.platformPublishedAt ? Date.parse(content.platformPublishedAt) : NaN
    return Number.isFinite(date) ? [{ content, date }] : []
  }).sort((a, b) => b.date - a.date).map(({ content }) => content)
}
