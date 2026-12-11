import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'
import { safeCompare, createAdminSessionToken, type AdminRole } from '@/lib/utils'
import { validateCsrf } from '@/lib/csrf'
import { checkAuthLockout, recordAuthFailure, clearAuthLockout } from '@/lib/admin-auth-rate-limit'
import { createPending2faToken } from '@/lib/totp'
import { getClientIp, logApiAudit } from '@/lib/api-key-auth'

export async function POST(request: NextRequest) {
  try {
    const csrfError = validateCsrf(request)
    if (csrfError) return csrfError

    const clientIp = getClientIp(request)
    const lockout = await checkAuthLockout('login', clientIp, 'human_panel')
    if (lockout.blocked) {
      return NextResponse.json(
        {
          error: 'Too many login attempts. Please try again in 15 minutes.',
          retryAfterSeconds: lockout.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(lockout.retryAfterSeconds) },
        }
      )
    }

    const body = await request.json().catch(() => ({ password: '' }))
    const password = typeof body.password === 'string' ? body.password : ''

    const adminPassword = process.env.ADMIN_PASSWORD
    const editorPassword = process.env.EDITOR_PASSWORD || process.env.EDITOR_PASSWORD_CHEEMA
    if (!adminPassword) {
      return NextResponse.json({ error: 'Admin access is not configured' }, { status: 500 })
    }

    const isAdmin = safeCompare(password, adminPassword)
    const isEditor = Boolean(editorPassword) && safeCompare(password, editorPassword)

    if (!isAdmin && !isEditor) {
      const fail = await recordAuthFailure('login', clientIp, 'human_panel', 'invalid_password')
      if (fail.lockedNow) {
        return NextResponse.json(
          {
            error: 'Too many login attempts. Please try again in 15 minutes.',
            retryAfterSeconds: fail.retryAfterSeconds,
          },
          {
            status: 429,
            headers: { 'Retry-After': String(fail.retryAfterSeconds) },
          }
        )
      }
      return NextResponse.json({ error: 'Incorrect login details.' }, { status: 401 })
    }

    const role: AdminRole = isAdmin ? 'admin' : 'editor'
    await clearAuthLockout('login', clientIp, 'human_panel')

    const { data: cred } = await supabaseAdmin
      .from('admin_totp_credentials')
      .select('enabled, session_version')
      .eq('role', role)
      .maybeSingle()

    if (cred?.enabled) {
      const pending = createPending2faToken(role)
      const response = NextResponse.json({ requiresTotp: true, role })
      response.cookies.set('admin_2fa_pending', pending.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 300,
        path: '/',
      })
      return response
    }

    const sessionVersion = cred?.session_version ?? 1
    await logApiAudit({
      keyName: `Admin Panel (${role})`,
      action: 'auth:login_success',
      entityType: 'admin_auth',
      entityId: role,
      ip: clientIp,
      status: 'success',
      details: { twoFactor: false },
    })

    const response = NextResponse.json({ success: true, role, requiresTotp: false })
    response.cookies.set('admin_session', createAdminSessionToken(role, sessionVersion), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 60 * 60 * 24,
      path: '/',
    })
    return response
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
