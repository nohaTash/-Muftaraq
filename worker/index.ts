import { verifyAccessAssertion, type AccessEnvironment } from './access'
import { serveMedia, type MediaObject } from './media'
import { teamMediaAllowlist } from './team-media'

interface TeamEnvironment extends AccessEnvironment {
  TEAM_HOSTNAME?: string
  AI_ORIGIN?: string
  MUFTARAQ_SERVICE_TOKEN?: string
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
    if (new URL(request.url).pathname === '/api/muftaraq-ai') return forwardAgent(request, env)
    if (env.TEAM_MEDIA_ENABLED !== 'true') return notFound(request)
    return teamWorker.fetch(request, env)
  },
} satisfies ExportedHandler<TeamEnvironment>

async function forwardAgent(request: Request, env: TeamEnvironment) {
  const url = new URL(request.url)
  if (!env.AI_ORIGIN || !/^https:\/\/[a-z0-9.-]+$/i.test(env.AI_ORIGIN) ||
      !env.MUFTARAQ_SERVICE_TOKEN || env.MUFTARAQ_SERVICE_TOKEN.length < 32 ||
      url.protocol !== 'https:' || url.host !== env.TEAM_HOSTNAME ||
      request.method !== 'POST' || request.headers.get('Origin') !== url.origin ||
      request.headers.get('Content-Type')?.split(';')[0] !== 'application/json' ||
      !await verifyAccessAssertion(request, env)) return notFound(request)
  const size = Number(request.headers.get('Content-Length'))
  if (!size || size > 32768) return new Response(null, { status: 413 })
  try {
    const response = await fetch(env.AI_ORIGIN + '/api/muftaraq-ai', {
      method: 'POST', redirect: 'error', body: request.body,
      headers: { 'Authorization': 'Bearer ' + env.MUFTARAQ_SERVICE_TOKEN, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(290000),
    })
    const ok = response.ok && response.headers.get('Content-Type')?.includes('application/json')
    return new Response(ok ? response.body : '{}', {
      status: ok ? 200 : response.status === 429 ? 429 : 502,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    })
  } catch {
    return Response.json({}, { status: 502 })
  }
}
