#!/usr/bin/env node
/**
 * Server-side ONLY emergency 2FA recovery script.
 * Usage:
 *   node --env-file=.env.local scripts/reset-admin-2fa.mjs admin
 *
 * Disables TOTP 2FA for the specified role ('admin' or 'editor'),
 * deletes all backup codes, bumps session_version to revoke active cookies,
 * and records an 'auth:totp_reset' entry in api_audit_log.
 */
import { createClient } from '@supabase/supabase-js'

const role = process.argv[2] || 'admin'
if (role !== 'admin' && role !== 'editor') {
  console.error('Usage: node scripts/reset-admin-2fa.mjs <admin|editor>')
  process.exit(1)
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !serviceKey) {
  console.error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.')
  process.exit(1)
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false } })

const { data: existing, error: fetchErr } = await supabase
  .from('admin_totp_credentials')
  .select('session_version')
  .eq('role', role)
  .maybeSingle()

if (fetchErr) {
  console.error('Failed to read admin_totp_credentials:', fetchErr.message)
  process.exit(1)
}

const nextVersion = (existing?.session_version ?? 1) + 1
const nowIso = new Date().toISOString()

const { error: updErr } = await supabase
  .from('admin_totp_credentials')
  .upsert(
    {
      role,
      enabled: false,
      secret_encrypted: null,
      pending_secret_encrypted: null,
      last_used_step: null,
      session_version: nextVersion,
      updated_at: nowIso,
    },
    { onConflict: 'role' }
  )

if (updErr) {
  console.error('Failed to reset 2FA:', updErr.message)
  process.exit(1)
}

await supabase.from('admin_totp_backup_codes').delete().eq('role', role)

await supabase.from('api_audit_log').insert({
  key_id: null,
  key_name: `Server CLI (${role})`,
  action: 'auth:totp_reset',
  entity_type: 'admin_auth',
  entity_id: role,
  ip_address: 'server-cli',
  status: 'success',
  details: { reason: 'server_side_recovery', nextSessionVersion: nextVersion },
  timestamp: nowIso,
})

console.log(`2FA reset complete for role="${role}". New session_version=${nextVersion}.`)
