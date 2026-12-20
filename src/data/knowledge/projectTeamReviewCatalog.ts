import type { Content, MediaAsset, MediaIdentity } from '../../types/media'
import { mediaRoute } from './mediaRoute'
import identities from './team-review-identities.json' with { type: 'json' }

const reviewPaths = new Map(identities.map(identity => [mediaRoute(identity), identity.legacyPath]))

export function projectTeamReviewCatalog(contents: readonly Content[]): Content[] {
  const resolved = new Set<string>()

  function project(asset: MediaAsset, source: MediaIdentity) {
    const path = mediaRoute(source)
    const legacy = reviewPaths.get(path)
    if (!legacy) return asset
    if (asset.rights === 'unconfirmed' || asset.available === false) throw new Error(`Team review rights or availability unresolved for ${path}`)
    if (asset.id !== source.mediaId || asset.url !== legacy) throw new Error(`Team review source URL or identity mismatch for ${path}`)
    return { ...asset, url: path }
  }

  const projected = contents.map(content => {
    const forContent = (asset: MediaAsset) => ({ contentId: content.id, versionId: content.versionId, mediaId: asset.id })
    const catalogAsset = (asset: MediaAsset) => {
      const updated = project(asset, forContent(asset))
      if (updated !== asset) {
        if (content.playbackRestricted) throw new Error(`Team review playback rights restricted for ${updated.url}`)
        resolved.add(updated.url)
      }
      return updated
    }

    return {
      ...content,
      ...(content.audio && { audio: catalogAsset(content.audio) }),
      ...(content.mediaAssets && { mediaAssets: content.mediaAssets.map(catalogAsset) }),
      ...(content.branchGraph && { branchGraph: {
        ...content.branchGraph,
        forks: content.branchGraph.forks.map(fork => ({
          ...fork,
          options: fork.options.map(option => ({
            ...option,
            path: { ...option.path, clips: option.path.clips.map(clip => ({
              ...clip,
              media: project(clip.media, clip.source ?? forContent(clip.media)),
            })) },
          })),
        })),
      } }),
    }
  })

  for (const path of reviewPaths.keys()) {
    if (!resolved.has(path)) throw new Error(`Team review mapping has no catalog asset for ${path}`)
  }
  return projected
}
