import { createRemoteJWKSet, jwtVerify } from 'jose'

export interface AccessEnvironment {
  ACCESS_ISSUER?: string
  ACCESS_AUDIENCE?: string
}

const teamIssuer = /^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.cloudflareaccess\.com$/
const applicationAudience = /^[a-zA-Z0-9_-]+$/

let cachedKeys: { issuer: string; jwks: ReturnType<typeof createRemoteJWKSet> } | undefined

export async function verifyAccessAssertion(request: Request, env: AccessEnvironment): Promise<boolean> {
  const assertion = request.headers.get('Cf-Access-Jwt-Assertion')
  const { ACCESS_ISSUER: issuer, ACCESS_AUDIENCE: audience } = env
  if (!assertion || !issuer || !teamIssuer.test(issuer) || !audience || !applicationAudience.test(audience)) return false

  try {
    if (cachedKeys?.issuer !== issuer) {
      cachedKeys = {
        issuer,
        jwks: createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer), {
          timeoutDuration: 3000,
          cooldownDuration: 5000,
          cacheMaxAge: 5 * 60_000,
        }),
      }
    }

    const { payload, protectedHeader } = await jwtVerify(assertion, cachedKeys.jwks, {
      algorithms: ['RS256'],
      issuer,
      audience,
      requiredClaims: ['iss', 'aud', 'exp', 'iat', 'sub', 'type'],
    })

    return typeof protectedHeader.kid === 'string' && protectedHeader.kid.length > 0 &&
      payload.type === 'app' && typeof payload.sub === 'string' && payload.sub.trim().length > 0
  } catch {
    return false
  }
}
