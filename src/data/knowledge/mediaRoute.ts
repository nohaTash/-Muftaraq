import type { MediaIdentity } from '../../types/media'

export function mediaRoute({ contentId, versionId, mediaId }: MediaIdentity) {
  return `/media/${contentId}/${versionId}/${mediaId}`
}
