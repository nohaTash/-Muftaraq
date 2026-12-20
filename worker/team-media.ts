import { mediaRoute } from '../src/data/knowledge/mediaRoute'
import identities from '../src/data/knowledge/team-review-identities.json' with { type: 'json' }
import keys from './team-review-objects.json' with { type: 'json' }

const objectKeys: Record<string, string> = keys
export const teamMediaAllowlist = new Map<string, { key: string; contentType: string }>()

if (Object.keys(objectKeys).length !== identities.length) {
  throw new Error('Team media identities and storage mappings have different counts')
}

for (const identity of identities) {
  const key = objectKeys[identity.mediaId]
  const path = mediaRoute(identity)
  if (!key || teamMediaAllowlist.has(path) || teamMediaAllowlist.has(identity.legacyPath)) {
    throw new Error(`Invalid team media mapping for ${path}`)
  }
  const object = { key, contentType: 'audio/mpeg' }
  teamMediaAllowlist.set(path, object)
  teamMediaAllowlist.set(identity.legacyPath, object)
}
