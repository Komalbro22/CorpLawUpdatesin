import { NextRequest, NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/admin-auth'
import { supabaseAdmin } from '@/lib/supabase-server'
import { hashApiKey, getClientIp, touchLastUsed, recordInvalidKeyAttempt, checkIpLockout } from '@/lib/api-key-auth'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  // Reject keys passed in query strings
  if (request.nextUrl.searchParams.has('key') || request.nextUrl.searchParams.has('api_key') || request.nextUrl.searchParams.has('token')) {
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

  // 1. Check session cookie
  const session = await getAdminSession()
  if (session) {
    return NextResponse.json({
      type: 'session',
      role: session.role,
      server_time: new Date().toISOString(),
    })
  }

  // 2. Check Bearer or x-api-key header
  const authHeader = request.headers.get('authorization')
  const xApiKeyHeader = request.headers.get('x-api-key')
  let rawKey = ''
  if (authHeader && authHeader.startsWith('Bearer ')) {
    rawKey = authHeader.substring(7).trim()
  } else if (xApiKeyHeader) {
    rawKey = xApiKeyHeader.trim()
  }

  if (authHeader?.startsWith('Bearer ') || xApiKeyHeader !== null) {
    const clientIp = getClientIp(request)

    if (!rawKey) {
      return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Empty API key token' } }, { status: 401 })
    }

    const lockout = await checkIpLockout(clientIp)
    if (lockout.locked) {
      return NextResponse.json(
        {
          error: {
            code: 'IP_LOCKED_OUT',
            message: `Too many invalid API key attempts from this IP address. Please wait ${lockout.retryAfter || 900} seconds.`,
          },
        },
        {
          status: 429,
          headers: { 'Retry-After': String(lockout.retryAfter || 900) },
        }
      )
    }

    const keyHash = hashApiKey(rawKey)
    const { data: keyRecord, error } = await supabaseAdmin
      .from('api_keys')
      .select('id, name, prefix, scopes, status')
      .eq('key_hash', keyHash)
      .single()

    if (error || !keyRecord || keyRecord.status !== 'active') {
      await recordInvalidKeyAttempt(clientIp)
      return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Invalid or revoked API key' } }, { status: 401 })
    }

    // Touch last used timestamp
    await touchLastUsed(keyRecord.id)

    return NextResponse.json({
      type: 'api_key',
      key_name: keyRecord.name,
      prefix: keyRecord.prefix,
      scopes: keyRecord.scopes || [],
      server_time: new Date().toISOString(),
    })
  }

  return NextResponse.json(
    { error: { code: 'UNAUTHORIZED', message: 'Authentication required via session cookie, Authorization: Bearer, or x-api-key header.' } },
    { status: 401 }
  )
}
