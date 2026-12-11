import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { validateCsrf } from '@/lib/csrf'

async function hashHMACSHA256(data: string, secret: string): Promise<string> {
    const encoder = new TextEncoder()
    const keyData = encoder.encode(secret)
    const key = await crypto.subtle.importKey(
        'raw',
        keyData,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
    )
    const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(data))
    const hashArray = Array.from(new Uint8Array(signatureBuffer))
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

function timingSafeEqualEdge(a: string, b: string): boolean {
    if (a.length !== b.length) {
        return false
    }
    let result = 0
    for (let i = 0; i < a.length; i++) {
        result |= a.charCodeAt(i) ^ b.charCodeAt(i)
    }
    return result === 0
}

const SUPER_ADMIN_PREFIXES = [
    '/admin/settings',
    '/admin/subscribers',
    '/admin/newsletter',
    '/admin/rates',
    '/admin/repo-rate',
    '/admin/rule-engine',
    '/admin/rule-learning',
    '/admin/partner-interests',
    '/admin/notifications',
    '/admin/audit-log',
    '/api/admin/settings',
    '/api/admin/api-keys',
    '/api/admin/subscribers',
    '/api/admin/newsletter',
    '/api/admin/rates',
    '/api/admin/repo-rate',
    '/api/admin/rules',
    '/api/admin/rule-learning',
    '/api/admin/partner-interests',
    '/api/admin/notifications',
    '/api/admin/audit-log',
    '/api/admin/documents/analytics',
    '/api/admin/push-stats',
    '/api/admin/seed-intents',
    '/api/notifications/send',
]

export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl
    const isAdminRoute =
        pathname.startsWith('/admin') ||
        pathname.startsWith('/api/admin') ||
        pathname === '/api/notifications/send'
    const isLoginPage =
        pathname === '/admin/login' ||
        pathname === '/api/admin/login' ||
        pathname === '/api/admin/login/verify-totp'
    const isApi = pathname.startsWith('/api/')
    const authHeader = request.headers.get('authorization')
    const xApiKey = request.headers.get('x-api-key')
    const hasApiKeyHeader =
        isApi &&
        ((!!authHeader && authHeader.startsWith('Bearer ') && authHeader.substring(7).trim().length > 0) ||
            Boolean(xApiKey && xApiKey.trim().length > 0))
    const session = request.cookies.get('admin_session')

    // Security: Reject API keys passed in query strings on admin routes
    if (pathname.startsWith('/api/admin')) {
        const searchParams = request.nextUrl.searchParams
        if (searchParams.has('key') || searchParams.has('api_key') || searchParams.has('token')) {
            return NextResponse.json(
                {
                    error: {
                        code: 'INVALID_TRANSPORT',
                        message: 'API keys must be passed exclusively via Authorization: Bearer or x-api-key header. Query string keys are forbidden for security.',
                    },
                },
                { status: 400 }
            )
        }
    }

    // CSRF Check on state-changing requests to admin & notification API routes.
    // Pure server-to-server API key requests (no admin_session cookie) are immune to CSRF.
    // If an admin_session cookie is present, always enforce CSRF (prevents Bearer-header CSRF bypass).
    if (
        (pathname.startsWith('/api/admin') || pathname === '/api/notifications/send') &&
        !isLoginPage &&
        (!hasApiKeyHeader || Boolean(session))
    ) {
        const csrfError = validateCsrf(request)
        if (csrfError) {
            return csrfError
        }
    }

    if (isAdminRoute && !isLoginPage) {
        // Pure server-to-server API key requests (no session cookie) pass to route handlers
        // where verifyAdminOrKey validates the key and scopes (and session-only routes reject with 401).
        if (hasApiKeyHeader && !session) {
            return NextResponse.next()
        }

        const unauthorizedResponse = () => {
            if (isApi) {
                return NextResponse.json(
                    { error: { code: 'UNAUTHORIZED', message: 'Authentication required via session cookie or API key.' } },
                    { status: 401 }
                )
            }
            return NextResponse.redirect(new URL('/admin/login', request.url))
        }

        if (!session) {
            return unauthorizedResponse()
        }

        const adminPassword = process.env.ADMIN_PASSWORD
        const adminSalt = process.env.ADMIN_SECRET_SALT

        if (!adminPassword || !adminSalt) {
            console.error(
                'CRITICAL: ADMIN_PASSWORD or ADMIN_SECRET_SALT missing from environment variables'
            )
            return unauthorizedResponse()
        }

        const parts = session.value.split('.')
        if (parts.length !== 2) {
            return unauthorizedResponse()
        }

        const [payloadB64, signature] = parts
        const expected = await hashHMACSHA256(payloadB64, adminPassword + adminSalt)

        // Timing-safe comparison to prevent timing attacks
        if (!timingSafeEqualEdge(signature, expected)) {
            return unauthorizedResponse()
        }

        try {
            const payload = JSON.parse(atob(payloadB64))
            if (!payload.exp || Date.now() > payload.exp) {
                return unauthorizedResponse()
            }
            if (payload.role !== 'admin' && payload.role !== 'editor') {
                return unauthorizedResponse()
            }

            // Editor route access guard (cannot be bypassed by adding an Authorization header)
            if (payload.role === 'editor') {
                const isBlockedForEditor = SUPER_ADMIN_PREFIXES.some(prefix => pathname.startsWith(prefix))
                if (isBlockedForEditor) {
                    if (isApi) {
                        return NextResponse.json({ error: 'Forbidden: Access restricted to super administrators' }, { status: 403 })
                    }
                    return NextResponse.redirect(new URL('/admin/articles', request.url))
                }
            }
        } catch {
            return unauthorizedResponse()
        }
    }

    return NextResponse.next()
}

export const config = {
    matcher: ['/admin/:path*', '/api/admin/:path*', '/api/notifications/send'],
}
