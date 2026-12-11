import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { supabaseAdmin } from '@/lib/supabase-server'
import { createAdminSessionToken } from '@/lib/utils'
import { validateCsrf } from '@/lib/csrf'
import { getClientIp, logApiAudit } from '@/lib/api-key-auth'
import { checkAuthLockout, recordAuthFailure, clearAuthLockout } from '@/lib/admin-auth-rate-limit'
import { decryptSecret, hashBackupCode, verifyPending2faToken, verifyTotpCode } from '@/lib/totp'

export async function POST(request: NextRequest) {
  try {
    const csrfError = validateCsrf(request)
    if (csrfError) return csrfError

    const pendingToken = request.cookies.get('admin_2fa_pending')?.value
    if (!pendingToken) {
      return NextResponse.json({ error: 'Incorrect login details.' }, { status: 401 })
    }

    const pending = verifyPending2faToken(pendingToken)
    if (!pending) {
      return NextResponse.json({ error: 'Incorrect login details.' }, { status: 401 })
    }

    // Replay protection for pending 2FA token
    const { data: usedToken } = await supabaseAdmin
      .from('admin_2fa_used_tokens')
      .select('jti')
      .eq('jti', pending.jti)
      .maybeSingle()

    if (usedToken) {
      return NextResponse.json({ error: 'Incorrect login details.' }, { status: 401 })
    }

    const clientIp = getClientIp(request)
    const lockout = await checkAuthLockout('totp', clientIp, pending.role)
    if (lockout.blocked) {
      return NextResponse.json(
        {
          error: 'Too many verification attempts. Please try again in 15 minutes.',
          retryAfterSeconds: lockout.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(lockout.retryAfterSeconds) },
        }
      )
    }

    const body = await request.json().catch(() => ({}))
    const code = typeof body.code === 'string' ? body.code.trim() : ''
    const isBackupCode = Boolean(body.isBackupCode)

    if (!code) {
      return NextResponse.json({ error: 'Incorrect login details.' }, { status: 401 })
    }

    const { data: cred } = await supabaseAdmin
      .from('admin_totp_credentials')
      .select('enabled, secret_encrypted, last_used_step, session_version')
      .eq('role', pending.role)
      .maybeSingle()

    if (!cred?.enabled || !cred.secret_encrypted) {
      return NextResponse.json({ error: 'Incorrect login details.' }, { status: 401 })
    }

    let verifiedVia: 'totp' | 'backup_code' | null = null
    let nextStep: number | null = null
    let matchedBackupId: string | null = null

    if (!isBackupCode) {
      const secret = decryptSecret(cred.secret_encrypted)
      const check = verifyTotpCode(secret, code, cred.last_used_step)
      if (check.valid) {
        verifiedVia = 'totp'
        nextStep = check.step
      }
    } else {
      const candidateHash = hashBackupCode(code)
      const candidateBuf = Buffer.from(candidateHash, 'hex')
      const { data: backupRows } = await supabaseAdmin
        .from('admin_totp_backup_codes')
        .select('id, code_hash')
        .eq('role', pending.role)
        .is('used_at', null)

      for (const row of backupRows || []) {
        try {
          const rowBuf = Buffer.from(row.code_hash, 'hex')
          if (rowBuf.length === candidateBuf.length && timingSafeEqual(rowBuf, candidateBuf)) {
            verifiedVia = 'backup_code'
            matchedBackupId = row.id
            break
          }
        } catch {
          // ignore malformed hash row
        }
      }
    }

    if (!verifiedVia) {
      const fail = await recordAuthFailure(
        'totp',
        clientIp,
        pending.role,
        isBackupCode ? 'invalid_backup_code' : 'invalid_totp'
      )
      if (fail.lockedNow) {
        return NextResponse.json(
          {
            error: 'Too many verification attempts. Please try again in 15 minutes.',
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

    // Consume pending token jti & clear TOTP lockout
    await Promise.all([
      supabaseAdmin.from('admin_2fa_used_tokens').insert({
        jti: pending.jti,
        expires_at: new Date(pending.exp).toISOString(),
      }),
      clearAuthLockout('totp', clientIp, pending.role),
    ])

    const nowIso = new Date().toISOString()
    if (verifiedVia === 'totp' && nextStep !== null) {
      await supabaseAdmin
        .from('admin_totp_credentials')
        .update({
          last_used_step: nextStep,
          last_verified_at: nowIso,
          updated_at: nowIso,
        })
        .eq('role', pending.role)
    } else if (verifiedVia === 'backup_code' && matchedBackupId) {
      await Promise.all([
        supabaseAdmin
          .from('admin_totp_backup_codes')
          .update({ used_at: nowIso })
          .eq('id', matchedBackupId)
          .is('used_at', null),
        supabaseAdmin
          .from('admin_totp_credentials')
          .update({
            last_verified_at: nowIso,
            updated_at: nowIso,
          })
          .eq('role', pending.role),
      ])
    }

    await logApiAudit({
      keyName: `Admin Panel (${pending.role})`,
      action: verifiedVia === 'backup_code' ? 'auth:backup_code_used' : 'auth:login_success',
      entityType: 'admin_auth',
      entityId: pending.role,
      ip: clientIp,
      status: 'success',
      details: { twoFactor: true, method: verifiedVia },
    })

    const response = NextResponse.json({ success: true, role: pending.role })
    response.cookies.delete('admin_2fa_pending')
    response.cookies.set('admin_session', createAdminSessionToken(pending.role, cred.session_version), {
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
