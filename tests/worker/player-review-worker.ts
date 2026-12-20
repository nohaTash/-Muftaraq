import { mediaRoute } from '../../src/data/knowledge/mediaRoute'
import { serveMedia } from '../../worker/media'
import { teamMediaAllowlist } from '../../worker/team-media'
import fixtures from './player-review-media.json' with { type: 'json' }

const allowlist = new Map(teamMediaAllowlist)
for (const fixture of Object.values(fixtures)) allowlist.set(mediaRoute(fixture), fixture)

export default {
  fetch(request, env) {
    return serveMedia(request, env.MEDIA_BUCKET, allowlist)
  },
} satisfies ExportedHandler<Env>
