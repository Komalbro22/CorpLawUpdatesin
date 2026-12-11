import { NextRequest, NextResponse } from 'next/server'
import QRCode from 'qrcode'
import { timingSafeEqual } from 'crypto'
import { getAdminSession } from '@/lib/admin-auth'
import { supabaseAdmin } from '@/lib/supabase-server'
import { validateCsrf } from '@/lib/csrf'
import { createAdminSessionToken, safeCompare, type AdminRole } from '@/lib/utils'
import { getClientIp, logApiAudit } from '@/lib/api-key-auth'
import {
  buildOtpAuthUri,
  decryptSecret,
  encryptSecret,
  generateBackupCodes,
  generateTotpSecret,
  hashBackupCode,
  verifyTotpCode,
} from '@/lib/totp'

function verifyRolePassword(role: AdminRole, password: string): boolean {
  const adminPassword = process.env.ADMIN_PASSWORD || ''
  const editorPassword = process.env.EDITOR_PASSWORD || process.env.EDITOR_PASSWORD_CHEEMA || ''
  if (role === 'admin') {
    return Boolean(adminPassword) && safeCompare(password, adminPassword)
  }
  return Boolean(editorPassword) && safeCompare(password, editorPassword)
}

async function verifyTotpOrBackupForRole(
  role: AdminRole,
  code: string
): Promise<{ ok: true; method: 'totp' | 'backup_code'; step?: number; backupId?: string } | { ok: false }> {
  const { data: cred } = await supabaseAdmin
    .from('admin_totp_credentials')
    .select('enabled, secret_encrypted, last_used_step')
    .eq('role', role)
    .maybeSingle()

  if (!cred?.enabled || !cred.secret_encrypted) {
    return { ok: false }
  }

  const secret = decryptSecret(cred.secret_encrypted)
  const totpCheck = verifyTotpCode(secret, code, cred.last_used_step)
  if (totpCheck.valid) {
    return { ok: true, method: 'totp', step: totpCheck.step }
  }

  const candidateHash = hashBackupCode(code)
  const candidateBuf = Buffer.from(candidateHash, 'hex')
  const { data: rows } = await supabaseAdmin
    .from('admin_totp_backup_codes')
    .select('id, code_hash')
    .eq('role', role)
    .is('used_at', null)

  for (const row of rows || []) {
    try {
      const rowBuf = Buffer.from(row.code_hash, 'hex')
      if (rowBuf.length === candidateBuf.length && timingSafeEqual(rowBuf, candidateBuf)) {
        return { ok: true, method: 'backup_code', backupId: row.id }
      }
    } catch {
      // ignore malformed row
    }
  }

  return { ok: false }
}

export async function GET() {
  const session = await getAdminSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const [{ data: cred }, { count: remainingBackupCodes }, { data: recentEvents }] = await Promise.all([
    supabaseAdmin
      .from('admin_totp_credentials')
      .select('enabled, enrolled_at, last_verified_at, session_version')
      .eq('role', session.role)
      .maybeSingle(),
    supabaseAdmin
      .from('admin_totp_backup_codes')
      .select('id', { count: 'exact', head: true })
      .eq('role', session.role)
      .is('used_at', null),
    supabaseAdmin
      .from('api_audit_log')
      .select('id, action, status, ip_address, details, timestamp')
      .eq('entity_type', 'admin_auth')
      .order('timestamp', { ascending: false })
      .limit(10),
  ])

  return NextResponse.json({
    role: session.role,
    enabled: Boolean(cred?.enabled),
    enrolledAt: cred?.enrolled_at || null,
    lastVerifiedAt: cred?.last_verified_at || null,
    remainingBackupCodes: remainingBackupCodes || 0,
    recentEvents: recentEvents || [],
  })
}

export async function POST(request: NextRequest) {
  const csrfError = validateCsrf(request)
  if (csrfError) return csrfError

  const session = await getAdminSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const clientIp = getClientIp(request)
  const body = await request.json().catch(() => ({}))
  const action = typeof body.action === 'string' ? body.action : ''
  const nowIso = new Date().toISOString()

  if (action === 'start_enrol') {
    const secret = generateTotpSecret()
    const otpauthUri = buildOtpAuthUri(secret, session.role)
    const qrDataUrl = await QRCode.toDataURL(otpauthUri, { width: 220, margin: 2 })
    const encryptedPending = encryptSecret(secret)

    const { error: upsertErr } = await supabaseAdmin
      .from('admin_totp_credentials')
      .upsert(
        {
          role: session.role,
          pending_secret_encrypted: encryptedPending,
          updated_at: nowIso,
        },
        { onConflict: 'role' }
      )

    if (upsertErr) {
      console.error('[2FA start_enrol] Failed to store pending secret:', upsertErr)
      return NextResponse.json(
        { error: `Failed to initialize 2FA setup: ${upsertErr.message}` },
        { status: 500 }
      )
    }

    return NextResponse.json({
      qrDataUrl,
      manualSecret: secret,
      otpauthUri,
    })
  }

  if (action === 'confirm_enrol') {
    const code = typeof body.code === 'string' ? body.code.trim() : ''
    const { data: cred } = await supabaseAdmin
      .from('admin_totp_credentials')
      .select('pending_secret_encrypted, session_version')
      .eq('role', session.role)
      .maybeSingle()

    if (!cred?.pending_secret_encrypted) {
      return NextResponse.json({ error: 'No pending 2FA setup found. Please start again.' }, { status: 400 })
    }

    const secret = decryptSecret(cred.pending_secret_encrypted)
    const verifyRes = verifyTotpCode(secret, code)
    if (!verifyRes.valid) {
      return NextResponse.json({ error: 'Invalid 6-digit authenticator code.' }, { status: 400 })
    }

    const nextVersion = (cred.session_version ?? 1) + 1
    const { plainCodes, hashedCodes } = generateBackupCodes(10)

    const { error: updErr } = await supabaseAdmin
      .from('admin_totp_credentials')
      .update({
        enabled: true,
        secret_encrypted: cred.pending_secret_encrypted,
        pending_secret_encrypted: null,
        last_used_step: verifyRes.step,
        session_version: nextVersion,
        enrolled_at: nowIso,
        last_verified_at: nowIso,
        updated_at: nowIso,
      })
      .eq('role', session.role)

    if (updErr) {
      return NextResponse.json({ error: `Failed to enable 2FA: ${updErr.message}` }, { status: 500 })
    }

    await supabaseAdmin.from('admin_totp_backup_codes').delete().eq('role', session.role)
    const { error: backupErr } = await supabaseAdmin.from('admin_totp_backup_codes').insert(
      hashedCodes.map(codeHash => ({
        role: session.role,
        code_hash: codeHash,
      }))
    )

    if (backupErr) {
      return NextResponse.json({ error: `2FA enabled, but failed to store backup codes: ${backupErr.message}` }, { status: 500 })
    }

    await logApiAudit({
      keyName: `Admin Panel (${session.role})`,
      action: 'auth:totp_enrol',
      entityType: 'admin_auth',
      entityId: session.role,
      ip: clientIp,
      status: 'success',
      details: { backupCodesGenerated: plainCodes.length },
    })

    const response = NextResponse.json({
      enabled: true,
      backupCodes: plainCodes,
    })
    response.cookies.set('admin_session', createAdminSessionToken(session.role, nextVersion), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 60 * 60 * 24,
      path: '/',
    })
    return response
  }

  if (action === 'regenerate_backup_codes') {
    const password = typeof body.password === 'string' ? body.password : ''
    const code = typeof body.code === 'string' ? body.code.trim() : ''

    if (!verifyRolePassword(session.role, password)) {
      return NextResponse.json({ error: 'Incorrect credentials.' }, { status: 401 })
    }
    const factor = await verifyTotpOrBackupForRole(session.role, code)
    if (!factor.ok) {
      return NextResponse.json({ error: 'Incorrect credentials.' }, { status: 401 })
    }

    const { plainCodes, hashedCodes } = generateBackupCodes(10)
    await supabaseAdmin.from('admin_totp_backup_codes').delete().eq('role', session.role)
    await supabaseAdmin.from('admin_totp_backup_codes').insert(
      hashedCodes.map(codeHash => ({
        role: session.role,
        code_hash: codeHash,
      }))
    )

    await logApiAudit({
      keyName: `Admin Panel (${session.role})`,
      action: 'auth:backup_codes_regenerated',
      entityType: 'admin_auth',
      entityId: session.role,
      ip: clientIp,
      status: 'success',
      details: { verifiedBy: factor.method, count: plainCodes.length },
    })

    return NextResponse.json({ backupCodes: plainCodes })
  }

  if (action === 'disable') {
    const password = typeof body.password === 'string' ? body.password : ''
    const code = typeof body.code === 'string' ? body.code.trim() : ''

    if (!verifyRolePassword(session.role, password)) {
      return NextResponse.json({ error: 'Incorrect credentials.' }, { status: 401 })
    }
    const factor = await verifyTotpOrBackupForRole(session.role, code)
    if (!factor.ok) {
      return NextResponse.json({ error: 'Incorrect credentials.' }, { status: 401 })
    }

    const { data: cred } = await supabaseAdmin
      .from('admin_totp_credentials')
      .select('session_version')
      .eq('role', session.role)
      .maybeSingle()

    const nextVersion = (cred?.session_version ?? 1) + 1

    await Promise.all([
      supabaseAdmin
        .from('admin_totp_credentials')
        .update({
          enabled: false,
          secret_encrypted: null,
          pending_secret_encrypted: null,
          last_used_step: null,
          session_version: nextVersion,
          updated_at: nowIso,
        })
        .eq('role', session.role),
      supabaseAdmin.from('admin_totp_backup_codes').delete().eq('role', session.role),
    ])

    await logApiAudit({
      keyName: `Admin Panel (${session.role})`,
      action: 'auth:totp_disable',
      entityType: 'admin_auth',
      entityId: session.role,
      ip: clientIp,
      status: 'success',
      details: { verifiedBy: factor.method },
    })

    const response = NextResponse.json({ enabled: false })
    response.cookies.set('admin_session', createAdminSessionToken(session.role, nextVersion), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 60 * 60 * 24,
      path: '/',
    })
    return response
  }

  return NextResponse.json({ error: 'Unsupported action' }, { status: 400 })
}
