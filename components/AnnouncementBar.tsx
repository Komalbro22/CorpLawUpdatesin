'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Megaphone, X } from 'lucide-react'

const DISMISSED_PREFIX = 'announcement_dismissed_v2:'

export default function AnnouncementBar() {
  const [data, setData] = useState<{ text: string; url: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    fetch('/api/settings/announcement')
      .then(async (r) => {
        if (!r.ok) return null
        const contentType = r.headers.get('content-type')
        if (contentType && contentType.includes('application/json')) {
          return r.json()
        }
        return null
      })
      .then((d) => {
        if (d && d.text?.trim()) {
          try {
            const key = `${DISMISSED_PREFIX}${d.text.trim().slice(0, 64)}`
            if (localStorage.getItem(key) === '1') {
              setDismissed(true)
            }
          } catch { /* localStorage unavailable */ }
          setData(d)
        }
        setLoading(false)
      })
      .catch(() => {
        setLoading(false)
      })
  }, [])

  function handleDismiss() {
    setDismissed(true)
    try {
      if (data?.text?.trim()) {
        localStorage.setItem(`${DISMISSED_PREFIX}${data.text.trim().slice(0, 64)}`, '1')
      }
    } catch { /* localStorage unavailable — dismiss only for this session via state */ }
  }

  if (loading || dismissed || !data?.text?.trim()) return null

  return (
    <div
      role="region"
      aria-label="Site announcement"
      className="fixed bottom-4 left-4 right-4 sm:left-1/2 sm:-translate-x-1/2 sm:max-w-2xl z-40 rounded-xl border border-amber-500/40 bg-amber-400 px-12 py-2.5 text-center text-sm font-semibold text-navy shadow-xl print:hidden"
    >
      {data.url ? (
        <Link
          href={data.url}
          target={data.url.startsWith('http') ? '_blank' : '_self'}
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 underline-offset-2 transition-colors hover:text-slate-800 hover:underline"
        >
          <Megaphone className="h-4 w-4 shrink-0 opacity-90" aria-hidden />
          <span>{data.text}</span>
          <span className="opacity-80" aria-hidden>-&gt;</span>
        </Link>
      ) : (
        <span className="inline-flex items-center justify-center gap-2">
          <Megaphone className="h-4 w-4 shrink-0 opacity-90" aria-hidden />
          {data.text}
        </span>
      )}
      <button
        onClick={handleDismiss}
        aria-label="Dismiss announcement"
        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-sm p-1 opacity-70 transition-opacity hover:opacity-100 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-navy/50"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  )
}

