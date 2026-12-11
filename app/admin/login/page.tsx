/* eslint-disable react/no-unescaped-entities */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
'use client'

import { useState, useEffect, useRef } from 'react'
import { Eye, EyeOff, Lock, ShieldCheck, ArrowLeft, Loader2, AlertCircle, KeyRound, Smartphone } from 'lucide-react'
import Link from 'next/link'

export default function AdminLogin() {
    const [step, setStep] = useState<'password' | 'totp'>('password')
    const [password, setPassword] = useState('')
    const [totpCode, setTotpCode] = useState('')
    const [useBackupCode, setUseBackupCode] = useState(false)
    const [showPassword, setShowPassword] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [lockSeconds, setLockSeconds] = useState(0)
    const [capsLockActive, setCapsLockActive] = useState(false)
    const inputRef = useRef<HTMLInputElement>(null)
    const totpInputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        if (step === 'password' && inputRef.current) {
            inputRef.current.focus()
        } else if (step === 'totp' && totpInputRef.current) {
            totpInputRef.current.focus()
        }
    }, [step, useBackupCode])

    useEffect(() => {
        if (lockSeconds <= 0) return
        const timer = setInterval(() => {
            setLockSeconds(prev => (prev > 1 ? prev - 1 : 0))
        }, 1000)
        return () => clearInterval(timer)
    }, [lockSeconds])

    const handleSubmit = async () => {
        if (!password || loading || lockSeconds > 0) return
        setLoading(true)
        setError('')

        try {
            const res = await fetch('/api/admin/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password }),
            })
            const data = await res.json().catch(() => ({}))

            if (res.ok) {
                if (data.requiresTotp) {
                    setStep('totp')
                    setPassword('')
                    setTotpCode('')
                    setError('')
                    return
                }
                window.location.href = '/admin/dashboard'
                return
            }

            if (res.status === 429) {
                const retryAfter = Number(data.retryAfterSeconds) || 900
                setLockSeconds(retryAfter)
                setError('Too many attempts. Try again in 15 minutes.')
            } else if (res.status === 401) {
                setError('Incorrect login details.')
            } else {
                setError('Something went wrong. Please try again.')
            }
        } catch {
            setError('Network error. Please check your connection.')
        } finally {
            setLoading(false)
        }
    }

    const handleVerifyTotp = async () => {
        if (!totpCode.trim() || loading || lockSeconds > 0) return
        setLoading(true)
        setError('')

        try {
            const res = await fetch('/api/admin/login/verify-totp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code: totpCode.trim(), isBackupCode: useBackupCode }),
            })
            const data = await res.json().catch(() => ({}))

            if (res.ok) {
                window.location.href = '/admin/dashboard'
                return
            }

            if (res.status === 429) {
                const retryAfter = Number(data.retryAfterSeconds) || 900
                setLockSeconds(retryAfter)
                setError('Too many attempts. Try again in 15 minutes.')
            } else if (res.status === 401) {
                setError('Incorrect login details.')
            } else {
                setError('Something went wrong. Please try again.')
            }
        } catch {
            setError('Network error. Please check your connection.')
        } finally {
            setLoading(false)
        }
    }

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.getModifierState && e.getModifierState('CapsLock')) {
            setCapsLockActive(true)
        } else {
            setCapsLockActive(false)
        }

        if (e.key === 'Enter') {
            handleSubmit()
        }
    }

    const handleKeyUp = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.getModifierState && e.getModifierState('CapsLock')) {
            setCapsLockActive(true)
        } else {
            setCapsLockActive(false)
        }
    }

    return (
        <div
            style={{
                backgroundColor: '#080c15',
                minHeight: '100vh',
                width: '100%',
            }}
            className="flex flex-col justify-center items-center p-4 sm:p-6 relative overflow-hidden selection:bg-amber-500 selection:text-slate-950"
        >
            {/* Ambient Background Lighting */}
            <div
                className="absolute inset-0 pointer-events-none"
                style={{
                    backgroundImage: `
                        radial-gradient(circle at 50% 0%, rgba(245, 158, 11, 0.15) 0%, transparent 60%),
                        radial-gradient(circle at 80% 90%, rgba(59, 130, 246, 0.08) 0%, transparent 50%),
                        radial-gradient(rgba(255, 255, 255, 0.04) 1px, transparent 1px)
                    `,
                    backgroundSize: '100% 100%, 100% 100%, 32px 32px',
                }}
                aria-hidden
            />

            {/* Top Navigation Bar */}
            <div className="w-full max-w-[440px] mb-6 flex justify-between items-center z-10 px-1">
                <Link
                    href="/"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white transition-all duration-200 group py-1.5 px-3 rounded-xl border border-slate-800 hover:border-slate-700 bg-slate-900/60 backdrop-blur-md shadow-xs"
                >
                    <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1 text-amber-400" />
                    <span>Return to public website</span>
                </Link>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-3 py-1 rounded-full shadow-xs backdrop-blur-md">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>System Active</span>
                </div>
            </div>

            {/* Main Auth Card */}
            <div
                style={{
                    backgroundColor: 'rgba(15, 23, 42, 0.88)',
                    boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255, 255, 255, 0.08), 0 0 40px -15px rgba(245, 158, 11, 0.12)',
                }}
                className="relative w-full max-w-[440px] backdrop-blur-2xl rounded-3xl p-7 sm:p-9 z-10 border border-slate-800/90"
            >
                {/* Logo & Header */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-linear-to-br from-amber-400 to-amber-600 text-slate-950 mb-4 shadow-lg shadow-amber-500/25 ring-4 ring-amber-500/10">
                        <Lock className="w-6 h-6 text-slate-950 font-extrabold" aria-hidden />
                    </div>
                    <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-white flex justify-center items-baseline gap-1">
                        <span>CorpLawUpdates</span>
                        <span className="text-amber-400 font-extrabold">.in</span>
                    </h1>
                    <p className="text-slate-400 text-xs sm:text-sm mt-1.5 font-medium">
                        Admin Command Center Authentication
                    </p>
                </div>

                {/* Password or 2FA Step */}
                {step === 'password' ? (
                <div className="space-y-4">
                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <label
                                htmlFor="admin-password"
                                className="block text-[11px] font-bold uppercase tracking-wider text-slate-300"
                            >
                                Security Passkey
                            </label>
                            {capsLockActive && (
                                <span className="text-[11px] text-amber-400 flex items-center gap-1 font-semibold animate-pulse">
                                    <AlertCircle className="w-3.5 h-3.5" /> Caps Lock On
                                </span>
                            )}
                        </div>

                        {/* Rock-solid Full-width Input Container */}
                        <div className="relative w-full" style={{ width: '100%' }}>
                            <input
                                ref={inputRef}
                                id="admin-password"
                                type={showPassword ? 'text' : 'password'}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                onKeyDown={handleKeyDown}
                                onKeyUp={handleKeyUp}
                                autoComplete="current-password"
                                style={{
                                    width: '100%',
                                    boxSizing: 'border-box',
                                    backgroundColor: '#030712',
                                    color: '#ffffff',
                                }}
                                className="block w-full border border-slate-700/90 focus:border-amber-400 focus:ring-4 focus:ring-amber-400/20 rounded-xl px-4 py-3.5 pr-12 text-white placeholder:text-slate-500 transition-all duration-200 text-sm font-medium outline-hidden shadow-inner"
                                placeholder="Enter admin passkey..."
                                disabled={loading || lockSeconds > 0}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-white rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-400/40 transition-colors duration-200 cursor-pointer z-10"
                                aria-label={showPassword ? 'Hide passkey' : 'Show passkey'}
                            >
                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                        </div>
                    </div>

                    {/* Error Notice */}
                    {error && (
                        <div
                            role="alert"
                            className="text-red-300 text-xs sm:text-sm bg-red-950/40 border border-red-500/30 px-3.5 py-2.5 rounded-xl font-medium flex items-center justify-between gap-2"
                        >
                            <span className="flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                                <span>{error}</span>
                            </span>
                            {lockSeconds > 0 && (
                                <span className="font-mono text-xs text-red-200 shrink-0 tabular-nums">
                                    {Math.floor(lockSeconds / 60)}:{String(lockSeconds % 60).padStart(2, '0')}
                                </span>
                            )}
                        </div>
                    )}

                    {/* High-Contrast Luxury Submit Button */}
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={loading || !password || lockSeconds > 0}
                        style={{
                            width: '100%',
                            boxSizing: 'border-box',
                        }}
                        className="w-full mt-2 bg-linear-to-r from-amber-400 via-amber-500 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold py-3.5 px-4 rounded-xl shadow-lg shadow-amber-500/25 hover:shadow-amber-500/35 active:scale-[0.99] transition-all duration-200 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center gap-2 cursor-pointer text-sm tracking-wide"
                    >
                        {loading ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                                <span>Authenticating Session…</span>
                            </>
                        ) : (
                            <>
                                <ShieldCheck className="w-4 h-4 text-slate-950 font-bold" />
                                <span>Authenticate & Open Dashboard</span>
                            </>
                        )}
                    </button>
                </div>
                ) : (
                <div className="space-y-4">
                    <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 px-3.5 py-2.5 text-xs text-amber-200 flex items-center gap-2">
                        {useBackupCode ? (
                            <KeyRound className="w-4 h-4 text-amber-400 shrink-0" />
                        ) : (
                            <Smartphone className="w-4 h-4 text-amber-400 shrink-0" />
                        )}
                        <span>
                            {useBackupCode
                                ? 'Enter one of your 8-character backup codes.'
                                : 'Enter the 6-digit code from your authenticator app.'}
                        </span>
                    </div>

                    <div>
                        <label
                            htmlFor="admin-totp"
                            className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-2"
                        >
                            {useBackupCode ? 'One-Time Backup Code' : 'Authenticator Code (6 digits)'}
                        </label>
                        <input
                            ref={totpInputRef}
                            id="admin-totp"
                            type="text"
                            inputMode={useBackupCode ? 'text' : 'numeric'}
                            autoComplete={useBackupCode ? 'off' : 'one-time-code'}
                            maxLength={useBackupCode ? 12 : 6}
                            value={totpCode}
                            onChange={(e) => setTotpCode(useBackupCode ? e.target.value.toUpperCase() : e.target.value.replace(/\D/g, '').slice(0, 6))}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') handleVerifyTotp()
                            }}
                            style={{
                                width: '100%',
                                boxSizing: 'border-box',
                                backgroundColor: '#030712',
                                color: '#ffffff',
                            }}
                            className="block w-full border border-slate-700/90 focus:border-amber-400 focus:ring-4 focus:ring-amber-400/20 rounded-xl px-4 py-3.5 text-center font-mono tracking-[0.25em] text-lg text-white placeholder:text-slate-500 placeholder:tracking-normal placeholder:text-sm transition-all duration-200 outline-hidden shadow-inner"
                            placeholder={useBackupCode ? 'XXXX-XXXX' : '000000'}
                            disabled={loading || lockSeconds > 0}
                        />
                    </div>

                    {error && (
                        <div
                            role="alert"
                            className="text-red-300 text-xs sm:text-sm bg-red-950/40 border border-red-500/30 px-3.5 py-2.5 rounded-xl font-medium flex items-center justify-between gap-2"
                        >
                            <span className="flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                                <span>{error}</span>
                            </span>
                            {lockSeconds > 0 && (
                                <span className="font-mono text-xs text-red-200 shrink-0 tabular-nums">
                                    {Math.floor(lockSeconds / 60)}:{String(lockSeconds % 60).padStart(2, '0')}
                                </span>
                            )}
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={handleVerifyTotp}
                        disabled={loading || !totpCode.trim() || lockSeconds > 0}
                        style={{ width: '100%', boxSizing: 'border-box' }}
                        className="w-full mt-2 bg-linear-to-r from-amber-400 via-amber-500 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold py-3.5 px-4 rounded-xl shadow-lg shadow-amber-500/25 hover:shadow-amber-500/35 active:scale-[0.99] transition-all duration-200 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center gap-2 cursor-pointer text-sm tracking-wide"
                    >
                        {loading ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                                <span>Verifying Code…</span>
                            </>
                        ) : (
                            <>
                                <ShieldCheck className="w-4 h-4 text-slate-950 font-bold" />
                                <span>Verify &amp; Open Dashboard</span>
                            </>
                        )}
                    </button>

                    <div className="flex items-center justify-between pt-1 text-xs">
                        <button
                            type="button"
                            onClick={() => {
                                setUseBackupCode(prev => !prev)
                                setTotpCode('')
                                setError('')
                            }}
                            className="text-amber-400 hover:text-amber-300 font-medium cursor-pointer"
                        >
                            {useBackupCode ? 'Use authenticator app code' : 'Use a backup code'}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setStep('password')
                                setTotpCode('')
                                setUseBackupCode(false)
                                setError('')
                            }}
                            className="text-slate-400 hover:text-slate-200 cursor-pointer"
                        >
                            Start over
                        </button>
                    </div>
                </div>
                )}

                {/* Card Security Footer */}
                <div className="mt-8 pt-5 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-slate-400 text-[11px] font-medium">
                    <div className="flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span>256-bit SSL Protected Gateway</span>
                    </div>
                    <span className="font-mono text-slate-500">v2.75.19</span>
                </div>
            </div>

            {/* Bottom Trust Micro-Badges */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-slate-500 text-[11px] font-medium z-10">
                <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-600" />
                    Encrypted Session
                </span>
                <span>·</span>
                <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-600" />
                    Direct DB Connection
                </span>
                <span>·</span>
                <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-600" />
                    Regulatory Intelligence Hub
                </span>
            </div>
        </div>
    )
}
