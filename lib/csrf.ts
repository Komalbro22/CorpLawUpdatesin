import { NextRequest, NextResponse } from 'next/server'

/**
 * CSRF Protection Helper for CorpLawUpdates.in
 * Validates Origin and Referer headers for state-changing requests (POST, PUT, DELETE, PATCH).
 * Fails closed when both Origin and Referer are missing.
 */
export function validateCsrf(request: NextRequest): NextResponse | null {
  const method = request.method.toUpperCase()
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    return null // Safe read-only methods pass automatically
  }

  const origin = request.headers.get('origin')
  const referer = request.headers.get('referer')
  const host = (request.headers.get('host') || '').toLowerCase()
  const hostName = host.split(':')[0]
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.corplawupdates.in'

  const allowedOrigins = new Set<string>([
    'https://www.corplawupdates.in',
    'https://corplawupdates.in',
  ])

  const addOrigin = (candidate: string | null | undefined) => {
    if (!candidate) return
    try {
      const parsed = new URL(candidate.trim())
      allowedOrigins.add(parsed.origin.toLowerCase())
    } catch {
      // ignore invalid configured origin
    }
  }

  addOrigin(siteUrl)
  addOrigin(siteUrl.replace('https://www.', 'https://'))

  // Explicit configured origin list (e.g. Amplify preview/staging domains)
  if (process.env.ALLOWED_ORIGINS) {
    for (const entry of process.env.ALLOWED_ORIGINS.split(',')) {
      addOrigin(entry)
    }
  }

  if (host) {
    allowedOrigins.add(`https://${host}`)
    if (
      process.env.NODE_ENV !== 'production' ||
      hostName === 'localhost' ||
      hostName === '127.0.0.1'
    ) {
      allowedOrigins.add(`http://${host}`)
    }
  }

  if (process.env.NODE_ENV !== 'production') {
    allowedOrigins.add('http://localhost:3000')
    allowedOrigins.add('http://127.0.0.1:3000')
  }

  // Check Origin header if present
  if (origin) {
    try {
      const originNormalized = new URL(origin).origin.toLowerCase()
      if (!allowedOrigins.has(originNormalized)) {
        console.warn(`[CSRF Guard] Blocked request with invalid origin: ${origin}`)
        return NextResponse.json({ error: 'CSRF Origin check failed' }, { status: 403 })
      }
      return null
    } catch {
      return NextResponse.json({ error: 'CSRF Origin check failed: invalid origin' }, { status: 403 })
    }
  }

  // Fallback to Referer header if Origin is omitted
  if (referer) {
    try {
      const refererOrigin = new URL(referer).origin.toLowerCase()
      if (!allowedOrigins.has(refererOrigin)) {
        console.warn(`[CSRF Guard] Blocked request with invalid referer: ${referer}`)
        return NextResponse.json({ error: 'CSRF Origin check failed' }, { status: 403 })
      }
      return null
    } catch {
      return NextResponse.json({ error: 'CSRF Origin check failed: invalid referer' }, { status: 403 })
    }
  }

  // Fail closed when both Origin and Referer are missing on cookie-authenticated mutations
  console.warn('[CSRF Guard] Blocked mutation lacking both Origin and Referer headers')
  return NextResponse.json({ error: 'Forbidden: Missing Origin or Referer header (CSRF protection)' }, { status: 403 })
}
