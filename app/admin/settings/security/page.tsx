'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, CheckCircle2, Copy, Download, KeyRound, Loader2, ShieldAlert, ShieldCheck, Smartphone } from 'lucide-react'
import { useToast } from '@/components/Toast'

interface AuditEvent {
  id: string
  action: string
  status: string
  ip_address: string | null
  details: Record<string, unknown> | null
  timestamp: string
}

interface SecurityStatus {
  role: 'admin' | 'editor'
  enabled: boolean
  enrolledAt: string | null
  lastVerifiedAt: string | null
  remainingBackupCodes: number
  recentEvents: AuditEvent[]
}

export default function AdminSecurityPage() {
  const { showToast } = useToast()
  const [status, setStatus] = useState<SecurityStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  // Enrolment state
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [manualSecret, setManualSecret] = useState<string | null>(null)
  const [confirmCode, setConfirmCode] = useState('')
  const [newBackupCodes, setNewBackupCodes] = useState<string[] | null>(null)

  // Disable / Regenerate state
  const [actionMode, setActionMode] = useState<'none' | 'regenerate' | 'disable'>('none')
  const [actionPassword, setActionPassword] = useState('')
  const [actionCode, setActionCode] = useState('')

  const loadStatus = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/security/totp')
      if (res.ok) {
        const data = await res.json()
        setStatus(data)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadStatus()
  }, [])

  const startEnrol = async () => {
    setBusy(true)
    try {
      const res = await fetch('/api/admin/security/totp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'start_enrol' }),
      })
      const data = await res.json()
      if (!res.ok) {
        showToast(data.error || 'Failed to start 2FA setup', 'error')
        return
      }
      setQrDataUrl(data.qrDataUrl)
      setManualSecret(data.manualSecret)
      setConfirmCode('')
    } finally {
      setBusy(false)
    }
  }

  const confirmEnrol = async () => {
    if (confirmCode.trim().length !== 6) return
    setBusy(true)
    try {
      const res = await fetch('/api/admin/security/totp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'confirm_enrol', code: confirmCode.trim() }),
      })
      const data = await res.json()
      if (!res.ok) {
        showToast(data.error || 'Invalid authenticator code', 'error')
        return
      }
      setQrDataUrl(null)
      setManualSecret(null)
      setConfirmCode('')
      setNewBackupCodes(data.backupCodes || [])
      showToast('Two-Factor Authentication enabled!', 'success')
      await loadStatus()
    } finally {
      setBusy(false)
    }
  }

  const handlePrivilegedAction = async () => {
    if (!actionPassword || !actionCode.trim()) return
    setBusy(true)
    try {
      const action = actionMode === 'regenerate' ? 'regenerate_backup_codes' : 'disable'
      const res = await fetch('/api/admin/security/totp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          password: actionPassword,
          code: actionCode.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        showToast(data.error || 'Verification failed', 'error')
        return
      }
      setActionPassword('')
      setActionCode('')
      setActionMode('none')
      if (action === 'regenerate_backup_codes') {
        setNewBackupCodes(data.backupCodes || [])
        showToast('New backup codes generated. Old codes invalidated.', 'success')
      } else {
        setNewBackupCodes(null)
        showToast('Two-Factor Authentication disabled.', 'success')
      }
      await loadStatus()
    } finally {
      setBusy(false)
    }
  }

  const copyBackupCodes = () => {
    if (!newBackupCodes) return
    navigator.clipboard.writeText(newBackupCodes.join('\n'))
    showToast('Backup codes copied to clipboard', 'success')
  }

  const downloadBackupCodes = () => {
    if (!newBackupCodes) return
    const text = `CorpLawUpdates.in Admin 2FA Backup Codes (${status?.role || 'admin'})\nGenerated: ${new Date().toISOString()}\nEach code can be used ONCE:\n\n${newBackupCodes.join('\n')}\n`
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `corplawupdates-2fa-backup-codes-${status?.role || 'admin'}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            href="/admin/settings"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Settings
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 font-heading">Admin Login Security &amp; 2FA</h1>
          <p className="text-sm text-slate-600">
            Free authenticator-app TOTP 2FA (Google Authenticator / Authy) for human panel logins. Scoped API keys are unaffected.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="admin-card p-8 flex items-center justify-center gap-2 text-slate-500 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading security status…
        </div>
      ) : (
        <>
          {/* Current Status Card */}
          <div className="admin-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {status?.enabled ? (
                  <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-700">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                ) : (
                  <div className="p-2.5 rounded-xl bg-amber-100 text-amber-700">
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-slate-900">
                      Status: {status?.enabled ? '2FA Enabled' : 'Not Enrolled'}
                    </h2>
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      role: {status?.role}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {status?.enabled
                      ? `Remaining one-time backup codes: ${status.remainingBackupCodes} of 10`
                      : 'Enable TOTP 2FA below after scanning the QR code with your authenticator app.'}
                  </p>
                </div>
              </div>

              {!status?.enabled && !qrDataUrl && (
                <button
                  type="button"
                  onClick={startEnrol}
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-navy text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  {busy ? 'Preparing…' : 'Set Up 2FA'}
                </button>
              )}

              {status?.enabled && actionMode === 'none' && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActionMode('regenerate')}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    Regenerate Backup Codes
                  </button>
                  <button
                    type="button"
                    onClick={() => setActionMode('disable')}
                    className="px-3.5 py-2 rounded-lg border border-red-300 text-red-700 text-xs font-semibold hover:bg-red-50 cursor-pointer"
                  >
                    Disable 2FA
                  </button>
                </div>
              )}
            </div>

            {/* QR Enrolment Wizard */}
            {qrDataUrl && (
              <div className="border-t border-slate-200 pt-5 space-y-4">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-amber-600" />
                  Step 1: Scan QR Code in Google Authenticator or Authy
                </h3>
                <div className="flex flex-col sm:flex-row items-start gap-6">
                  <img
                    src={qrDataUrl}
                    alt="TOTP QR Code"
                    width={192}
                    height={192}
                    className="rounded-xl border border-slate-200 bg-white p-2"
                  />
                  <div className="space-y-3 flex-1 min-w-0">
                    <div>
                      <p className="text-xs font-semibold text-slate-700 mb-1">Or enter secret manually:</p>
                      <code className="block text-xs font-mono bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 break-all select-all">
                        {manualSecret}
                      </code>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Step 2: Enter the 6-digit code from your app to activate 2FA
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={confirmCode}
                          onChange={(e) => setConfirmCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                          className="w-36 border border-slate-300 rounded-lg px-3 py-2 font-mono text-sm text-center tracking-widest"
                        />
                        <button
                          type="button"
                          onClick={confirmEnrol}
                          disabled={busy || confirmCode.length !== 6}
                          className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                        >
                          {busy ? 'Verifying…' : 'Verify & Enable'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setQrDataUrl(null)
                            setManualSecret(null)
                          }}
                          className="px-3 py-2 rounded-lg border border-slate-300 text-slate-600 text-xs font-medium hover:bg-slate-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* One-Time Backup Codes Display */}
            {newBackupCodes && (
              <div className="border-t border-slate-200 pt-5 space-y-3">
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-3">
                  <div className="flex items-start gap-2">
                    <KeyRound className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-bold text-sm text-amber-950">Save your one-time backup codes now</h3>
                      <p className="text-xs text-amber-800">
                        These codes are shown <strong>only once</strong>. Each code can be used once if you lose access to your authenticator app.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {newBackupCodes.map((code) => (
                      <div key={code} className="font-mono text-xs font-bold text-center bg-white border border-amber-200 rounded-md py-1.5 text-slate-900 select-all">
                        {code}
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={copyBackupCodes}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-semibold text-amber-950 hover:bg-amber-100 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy Codes
                    </button>
                    <button
                      type="button"
                      onClick={downloadBackupCodes}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Download .txt
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Regenerate or Disable Confirmation Form */}
            {actionMode !== 'none' && (
              <div className="border-t border-slate-200 pt-5 space-y-3">
                <h3 className="font-bold text-sm text-slate-900">
                  {actionMode === 'regenerate'
                    ? 'Regenerate Backup Codes (invalidates all unused old codes)'
                    : 'Disable Two-Factor Authentication'}
                </h3>
                <p className="text-xs text-slate-600">
                  Confirm with both your admin password and a valid TOTP (or unused backup) code.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="password"
                    value={actionPassword}
                    onChange={(e) => setActionPassword(e.target.value)}
                    placeholder="Admin password"
                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    value={actionCode}
                    onChange={(e) => setActionCode(e.target.value)}
                    placeholder="6-digit TOTP or backup code"
                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handlePrivilegedAction}
                    disabled={busy || !actionPassword || !actionCode.trim()}
                    className={`px-4 py-2 rounded-lg text-white text-xs font-bold disabled:opacity-50 cursor-pointer ${
                      actionMode === 'disable' ? 'bg-red-600 hover:bg-red-700' : 'bg-navy hover:bg-slate-800'
                    }`}
                  >
                    {busy ? 'Processing…' : actionMode === 'disable' ? 'Confirm Disable 2FA' : 'Generate New Codes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActionMode('none')
                      setActionPassword('')
                      setActionCode('')
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-slate-600 text-xs font-medium hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Recent Auth Audit Events */}
          <div className="admin-card p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-slate-900">Recent Login &amp; 2FA Audit Events</h2>
              <Link href="/admin/audit-log" className="text-xs font-semibold text-amber-700 hover:underline">
                Full Audit Log →
              </Link>
            </div>
            {status?.recentEvents && status.recentEvents.length > 0 ? (
              <div className="divide-y divide-slate-100 text-xs">
                {status.recentEvents.map((ev) => (
                  <div key={ev.id} className="py-2 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${ev.status === 'success' ? 'text-emerald-600' : 'text-red-500'}`} />
                      <span className="font-mono font-semibold text-slate-800">{ev.action}</span>
                      {ev.ip_address && <span className="text-slate-400">({ev.ip_address})</span>}
                    </div>
                    <span className="text-slate-500 shrink-0 tabular-nums">
                      {new Date(ev.timestamp).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No login or 2FA events recorded yet.</p>
            )}
          </div>
        </>
      )}
    </div>
  )
}
