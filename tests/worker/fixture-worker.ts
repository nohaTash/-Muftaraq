import { serveMedia } from '../../worker/media'
import fixtures from './media-fixtures.json' with { type: 'json' }

const allowlist = new Map(Object.values(fixtures).map(fixture => [fixture.path, fixture]))

export default {
  fetch(request, env) {
    return serveMedia(request, env.MEDIA_BUCKET, allowlist)
  },
} satisfies ExportedHandler<Env>
