import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { createHmac, timingSafeEqual } from 'crypto'
import type { AdminRole } from './utils'
import { supabaseAdmin } from './supabase-server'

export interface AdminSessionData {
    role: AdminRole
    exp: number
}

export async function getAdminSession(): Promise<AdminSessionData | null> {
    const adminPassword = process.env.ADMIN_PASSWORD
    const adminSalt = process.env.ADMIN_SECRET_SALT
    if (!adminPassword || !adminSalt) {
        console.error('CRITICAL: ADMIN_PASSWORD or ADMIN_SECRET_SALT missing from environment')
        return null
    }

    const cookieStore = await cookies()
    const session = cookieStore.get('admin_session')
    if (!session) return null

    const parts = session.value.split('.')
    if (parts.length !== 2) return null

    const [payloadB64, signature] = parts

    const secretKey = adminPassword + adminSalt
    const expectedSignature = createHmac('sha256', secretKey)
        .update(payloadB64)
        .digest('hex')

    // Timing-safe comparison of signatures
    try {
        const sigBuffer = Buffer.from(signature, 'hex')
        const expBuffer = Buffer.from(expectedSignature, 'hex')

        if (sigBuffer.length !== expBuffer.length || !timingSafeEqual(sigBuffer, expBuffer)) {
            return null
        }
    } catch {
        return null
    }

    try {
        const payload = JSON.parse(Buffer.from(payloadB64, 'base64').toString())
        if (!payload.exp || Date.now() > payload.exp) {
            return null
        }
        // Reject pending 2FA tokens or mismatched purposes
        if (payload.purpose && payload.purpose !== 'admin_session') {
            return null
        }
        // Fail closed on unrecognized or missing role claims
        if (payload.role !== 'admin' && payload.role !== 'editor') {
            return null
        }
        // Verify session_version against DB so 2FA enable/disable/reset revokes prior sessions
        const tokenSv = typeof payload.sv === 'number' ? payload.sv : 1
        const { data: cred } = await supabaseAdmin
            .from('admin_totp_credentials')
            .select('session_version')
            .eq('role', payload.role)
            .maybeSingle()
        const currentSv = cred?.session_version ?? 1
        if (tokenSv !== currentSv) {
            return null
        }
        return {
            role: payload.role as AdminRole,
            exp: payload.exp
        }
    } catch {
        return null
    }
}

/**
 * Returns true if valid session exists (either admin or editor)
 */
export async function verifyAdminSession(): Promise<boolean> {
    const session = await getAdminSession()
    return session !== null
}

/**
 * Returns true only if session has the required role (or super admin)
 */
export async function verifyAdminRole(allowedRoles: AdminRole[] = ['admin']): Promise<boolean> {
    const session = await getAdminSession()
    if (!session) return false
    return allowedRoles.includes(session.role)
}

/**
 * Enforces Super Admin ('admin') session on session-only admin routes.
 * Distinguishes 401 Unauthorized from 403 Forbidden.
 */
export async function requireSuperAdmin(): Promise<
    | { ok: true; session: AdminSessionData }
    | { ok: false; response: NextResponse }
> {
    const session = await getAdminSession()
    if (!session) {
        return {
            ok: false,
            response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
        }
    }
    if (session.role !== 'admin') {
        return {
            ok: false,
            response: NextResponse.json(
                { error: 'Forbidden: Super Admin access required' },
                { status: 403 }
            ),
        }
    }
    return { ok: true, session }
}

