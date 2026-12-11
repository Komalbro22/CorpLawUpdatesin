import { supabaseAdmin } from './supabase-server'
import { redis } from './redis-cache'
import { Ratelimit } from '@upstash/ratelimit'
import { logApiAudit } from './api-key-auth'

const WINDOW_MINUTES = 15
const WINDOW_MS = WINDOW_MINUTES * 60 * 1000
const MAX_ATTEMPTS = 5

export interface LockoutCheckResult {
  blocked: boolean
  retryAfterSeconds: number
  remainingAttempts: number
}

async function checkSingleDbBucket(key: string): Promise<{ blocked: boolean; retryAfterSeconds: number; attempts: number }> {
  const { data: row } = await supabaseAdmin
    .from('login_attempts')
    .select('ip, attempts, window_start')
    .eq('ip', key)
    .maybeSingle()

  if (!row) {
    return { blocked: false, retryAfterSeconds: 0, attempts: 0 }
  }

  const windowStartMs = new Date(row.window_start).getTime()
  const elapsedMs = Date.now() - windowStartMs

  if (elapsedMs >= WINDOW_MS) {
    await supabaseAdmin.from('login_attempts').delete().eq('ip', key)
    return { blocked: false, retryAfterSeconds: 0, attempts: 0 }
  }

  if (row.attempts >= MAX_ATTEMPTS) {
    const retryAfterSeconds = Math.max(1, Math.ceil((WINDOW_MS - elapsedMs) / 1000))
    return { blocked: true, retryAfterSeconds, attempts: row.attempts }
  }

  return { blocked: false, retryAfterSeconds: 0, attempts: row.attempts }
}

async function incrementSingleDbBucket(key: string): Promise<{ attempts: number; lockedNow: boolean; retryAfterSeconds: number }> {
  const { data: existing } = await supabaseAdmin
    .from('login_attempts')
    .select('ip, attempts, window_start')
    .eq('ip', key)
    .maybeSingle()

  const nowIso = new Date().toISOString()
  let nextAttempts = 1
  let windowStart = nowIso

  if (existing) {
    const elapsedMs = Date.now() - new Date(existing.window_start).getTime()
    if (elapsedMs < WINDOW_MS) {
      nextAttempts = (existing.attempts || 0) + 1
      windowStart = existing.window_start
    }
  }

  await supabaseAdmin
    .from('login_attempts')
    .upsert({ ip: key, attempts: nextAttempts, window_start: windowStart }, { onConflict: 'ip' })

  const elapsedMs = Date.now() - new Date(windowStart).getTime()
  const retryAfterSeconds = Math.max(1, Math.ceil((WINDOW_MS - elapsedMs) / 1000))
  return {
    attempts: nextAttempts,
    lockedNow: nextAttempts >= MAX_ATTEMPTS,
    retryAfterSeconds,
  }
}

/**
 * Checks dual-key lockout (IP + account/scope) using Supabase login_attempts as authoritative store,
 * with optional non-blocking Redis sliding window when Redis is configured and reachable.
 */
export async function checkAuthLockout(
  scope: 'login' | 'totp',
  clientIp: string,
  accountKey: string
): Promise<LockoutCheckResult> {
  const ipKey = `${scope}:ip:${clientIp}`
  const acctKey = `${scope}:acct:${accountKey}`

  // Optional Redis layer — falls back silently to DB-only if Redis is unavailable or errors
  if (redis) {
    try {
      const ratelimit = new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(MAX_ATTEMPTS, `${WINDOW_MINUTES} m`),
        prefix: `ratelimit:admin_${scope}`,
        analytics: false,
      })
      const { success, reset } = await ratelimit.limit(ipKey)
      if (!success) {
        const retryAfterSeconds = Math.max(1, Math.ceil((reset - Date.now()) / 1000))
        return { blocked: true, retryAfterSeconds, remainingAttempts: 0 }
      }
    } catch (err) {
      console.warn('[Admin Auth RateLimit] Redis unavailable, using DB table only:', err)
    }
  }

  const [ipState, acctState] = await Promise.all([
    checkSingleDbBucket(ipKey),
    checkSingleDbBucket(acctKey),
  ])

  if (ipState.blocked || acctState.blocked) {
    return {
      blocked: true,
      retryAfterSeconds: Math.max(ipState.retryAfterSeconds, acctState.retryAfterSeconds),
      remainingAttempts: 0,
    }
  }

  const maxUsed = Math.max(ipState.attempts, acctState.attempts)
  return {
    blocked: false,
    retryAfterSeconds: 0,
    remainingAttempts: Math.max(0, MAX_ATTEMPTS - maxUsed),
  }
}

export async function recordAuthFailure(
  scope: 'login' | 'totp',
  clientIp: string,
  accountKey: string,
  reason: string
): Promise<{ lockedNow: boolean; retryAfterSeconds: number; attempts: number }> {
  const ipKey = `${scope}:ip:${clientIp}`
  const acctKey = `${scope}:acct:${accountKey}`

  const [ipRes, acctRes] = await Promise.all([
    incrementSingleDbBucket(ipKey),
    incrementSingleDbBucket(acctKey),
  ])

  const attempts = Math.max(ipRes.attempts, acctRes.attempts)
  const lockedNow = ipRes.lockedNow || acctRes.lockedNow
  const retryAfterSeconds = Math.max(ipRes.retryAfterSeconds, acctRes.retryAfterSeconds)

  await logApiAudit({
    keyName: `Admin Panel (${accountKey})`,
    action: scope === 'login' ? 'auth:login_failed' : 'auth:totp_failed',
    entityType: 'admin_auth',
    entityId: accountKey,
    ip: clientIp,
    status: 'failure',
    details: { scope, reason, attempts },
  })

  if (lockedNow) {
    await logApiAudit({
      keyName: `Admin Panel (${accountKey})`,
      action: 'auth:lockout',
      entityType: 'admin_auth',
      entityId: accountKey,
      ip: clientIp,
      status: 'failure',
      details: { scope, attempts, lockoutMinutes: WINDOW_MINUTES },
    })
  }

  return { lockedNow, retryAfterSeconds, attempts }
}

export async function clearAuthLockout(
  scope: 'login' | 'totp',
  clientIp: string,
  accountKey: string
): Promise<void> {
  const ipKey = `${scope}:ip:${clientIp}`
  const acctKey = `${scope}:acct:${accountKey}`
  await Promise.all([
    supabaseAdmin.from('login_attempts').delete().eq('ip', ipKey),
    supabaseAdmin.from('login_attempts').delete().eq('ip', acctKey),
  ])
}
