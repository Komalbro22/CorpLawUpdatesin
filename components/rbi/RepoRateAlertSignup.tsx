'use client'

import React, { useState } from 'react'
import { Bell, CheckCircle2, Loader2 } from 'lucide-react'

export default function RepoRateAlertSignup() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [message, setMessage] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return

    setStatus('loading')
    setMessage('')

    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          source: 'repo-rate-page',
          source_page: 'https://www.corplawupdates.in/rbi/repo-rate',
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setStatus('error')
        setMessage(data.error || 'Could not subscribe right now. Please try again.')
        return
      }
      setStatus('success')
      setMessage(
        data.alreadySubscribed
          ? 'You are already subscribed for RBI MPC & regulatory alerts.'
          : 'Subscribed! You will receive an email whenever the RBI MPC updates the repo rate.'
      )
      setEmail('')
    } catch {
      setStatus('error')
      setMessage('Network error. Please try again.')
    }
  }

  return (
    <section className="bg-[#0B132B] text-white rounded-2xl border border-slate-800 p-6 sm:p-8 shadow-sm">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
            <Bell className="size-3.5" aria-hidden="true" />
            MPC Rate-Change Alert
          </div>
          <h2 className="font-heading font-bold text-lg sm:text-xl text-white">
            Get an email when the repo rate changes
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            One concise alert per MPC decision with the new Repo, SDF, MSF, Bank Rate, and EBLR impact. Nothing else.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="w-full lg:w-auto lg:min-w-[360px] space-y-2">
          <div className="flex flex-col sm:flex-row gap-2">
            <label htmlFor="repo-alert-email" className="sr-only">
              Email address for repo rate alerts
            </label>
            <input
              id="repo-alert-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your work email..."
              className="flex-1 rounded-xl bg-white/10 border border-white/20 px-4 py-2.5 text-sm text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#D4AF37]"
            />
            <button
              type="submit"
              disabled={status === 'loading'}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#D4AF37] hover:bg-amber-400 text-[#0B132B] font-bold text-xs sm:text-sm px-5 py-2.5 transition-colors disabled:opacity-60 cursor-pointer shrink-0"
            >
              {status === 'loading' ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Subscribing...
                </>
              ) : (
                'Notify Me'
              )}
            </button>
          </div>
          {status === 'success' && (
            <p className="text-xs text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
              {message}
            </p>
          )}
          {status === 'error' && (
            <p className="text-xs text-rose-300">{message}</p>
          )}
        </form>
      </div>
    </section>
  )
}
