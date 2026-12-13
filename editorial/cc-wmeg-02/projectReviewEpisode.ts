import { validateGraph } from '../../src/features/branching/branchingEngine'
import { canPlayContent, type Content } from '../../src/types/media'
import type { BranchGraph } from '../../src/types/branching'
import type { EpisodeDraft } from './draftTypes'

/** Project draft metadata onto an isolated review version of an existing licensed episode. */
export function projectReviewEpisode(source: Content, draft: EpisodeDraft): Content | undefined {
  if (draft.publicationStatus !== 'editorial-draft' || !canPlayContent(source) ||
      source.id !== draft.contentId || source.versionId !== draft.sourceVersionId ||
      draft.reviewVersionId === source.versionId || source.audio.id !== draft.mediaId ||
      source.audio.durationMs !== draft.durationMs) return

  if (!draft.segments.length || draft.segments.at(-1)?.endMs !== draft.durationMs ||
      draft.segments.some((segment, index) =>
        segment.versionId !== draft.reviewVersionId || segment.contentId !== source.id ||
        segment.startMs !== (draft.segments[index - 1]?.endMs ?? 0) ||
        segment.endMs <= segment.startMs || segment.durationMs !== segment.endMs - segment.startMs
      )) return

  if (draft.forks.some((fork) =>
    fork.contentId !== source.id || fork.versionId !== draft.reviewVersionId ||
    fork.options.some((option) =>
      option.sourceContentId !== source.id || option.sourceVersionId !== source.versionId ||
      option.mediaId !== source.audio.id || option.durationMs !== option.endMs - option.startMs
    )
  )) return

  const excerptMedia = {
    ...source.audio,
    license: {
      ...source.audio.license,
      changes: {
        ar: `${source.audio.license.changes.ar} الفرع يشغّل نطاقًا زمنيًا من الملف الأصلي.`,
        en: `${source.audio.license.changes.en} The branch plays a time range from this same file.`,
      },
    },
  }
  const branchGraph: BranchGraph = {
    contentId: source.id,
    versionId: draft.reviewVersionId,
    forks: draft.forks.map((fork) => ({
      id: fork.id,
      atMs: fork.atMs,
      segmentId: fork.segmentId,
      context: fork.context,
      defaultChoice: fork.defaultChoice,
      options: fork.options.map((option) => ({
        id: option.id,
        title: option.title,
        purpose: option.purpose,
        path: {
          kind: 'return',
          returnAtMs: option.returnAtMs,
          clips: [{
            id: `${option.id}-clip`,
            title: option.title,
            media: excerptMedia,
            startMs: option.startMs,
            endMs: option.endMs,
          }],
        },
      })),
    })),
  }
  const review = {
    ...source,
    type: 'interactive' as const,
    versionId: draft.reviewVersionId,
    title: { ar: `${source.title.ar} (مسودة للمراجعة)`, en: `${source.title.en} (Editorial review draft)` },
    segments: [...draft.segments],
    branchGraph,
  }
  return validateGraph(review, branchGraph).length === 0 ? review : undefined
}
