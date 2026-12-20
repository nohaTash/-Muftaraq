import { verifyAccessAssertion, type AccessEnvironment } from './access'
import { serveMedia, type MediaObject } from './media'
import { teamMediaAllowlist } from './team-media'

interface TeamEnvironment extends AccessEnvironment {
  TEAM_HOSTNAME?: string
  TEAM_MEDIA_ENABLED?: string
  MEDIA_BUCKET?: R2Bucket
}

function notFound(request: Request) {
  return new Response(request.method === 'HEAD' ? null : 'Not found', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

export function createTeamWorker(allowlist: ReadonlyMap<string, MediaObject>) {
  return {
    async fetch(request: Request, env: TeamEnvironment) {
      const { pathname, protocol, host } = new URL(request.url)
      if (pathname !== '/media' && !pathname.startsWith('/media/') && !allowlist.has(pathname)) return notFound(request)
      if (protocol !== 'https:' || host !== env.TEAM_HOSTNAME) return notFound(request)
      if (!await verifyAccessAssertion(request, env)) return notFound(request)

      if (!env.MEDIA_BUCKET || allowlist.size === 0) return notFound(request)
      return serveMedia(request, env.MEDIA_BUCKET, allowlist)
    },
  } satisfies ExportedHandler<TeamEnvironment>
}

const teamWorker = createTeamWorker(teamMediaAllowlist)

export default {
  fetch(request: Request, env: TeamEnvironment) {
    if (env.TEAM_MEDIA_ENABLED !== 'true') return notFound(request)
    return teamWorker.fetch(request, env)
  },
} satisfies ExportedHandler<TeamEnvironment>
