'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { ADSENSE_CLIENT_ID } from '@/components/AdSenseScript'

export type AdSlotVariant = 'in-article' | 'display'

interface AdSlotProps {
  variant?: AdSlotVariant
  slot?: string
  className?: string
}

const DEFAULT_SLOTS: Record<AdSlotVariant, string> = {
  'in-article': '5834781490',
  display: '8902304678',
}

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>
  }
}

/**
 * Minimalist, zero-CLS Google AdSense container for public editorial & tool pages.
 * Automatically excluded from print views and /admin routes, enforces light color-scheme
 * for ad readability in dark mode, and collapses if AdSense returns unfilled.
 */
export default function AdSlot({
  variant = 'display',
  slot,
  className = '',
}: AdSlotProps) {
  const pathname = usePathname()
  const insRef = useRef<HTMLModElement>(null)
  const resolvedSlot = slot || DEFAULT_SLOTS[variant]
  const [isUnfilled, setIsUnfilled] = useState(false)

  useEffect(() => {
    setIsUnfilled(false)
    if (!pathname || pathname.startsWith('/admin')) return
    const el = insRef.current
    if (!el) return

    const observer = new MutationObserver(() => {
      if (el.getAttribute('data-ad-status') === 'unfilled') {
        setIsUnfilled(true)
      }
    })
    observer.observe(el, { attributes: true, attributeFilter: ['data-ad-status'] })

    // Prevent duplicate push on the same <ins> element (React StrictMode / re-renders)
    if (!el.getAttribute('data-adsbygoogle-status')) {
      try {
        ;(window.adsbygoogle = window.adsbygoogle || []).push({})
      } catch {
        // Ignore ad-blocker or pre-script-load errors silently
      }
    }

    return () => observer.disconnect()
  }, [pathname, resolvedSlot])

  if (!pathname || pathname.startsWith('/admin') || isUnfilled) {
    return null
  }

  const isInArticle = variant === 'in-article'

  return (
    <aside
      aria-label="Advertisement"
      className={`print:hidden my-8 rounded-2xl border border-slate-200/75 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/50 px-3.5 py-3 sm:px-5 sm:py-4 ${className}`}
    >
      <div className="mb-2 flex items-center justify-between text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500 select-none">
        <span>Advertisement</span>
      </div>
      <div
        style={{ colorScheme: 'light' }}
        className={`w-full overflow-hidden rounded-xl dark:bg-white/95 dark:p-2 ${
          isInArticle ? 'min-h-[120px]' : 'min-h-[100px]'
        }`}
      >
        <ins
          key={`${pathname}-${resolvedSlot}`}
          ref={insRef}
          className="adsbygoogle"
          style={
            isInArticle
              ? { display: 'block', textAlign: 'center' }
              : { display: 'block' }
          }
          data-ad-client={ADSENSE_CLIENT_ID}
          data-ad-slot={resolvedSlot}
          {...(isInArticle
            ? {
                'data-ad-layout': 'in-article',
                'data-ad-format': 'fluid',
              }
            : {
                'data-ad-format': 'auto',
                'data-full-width-responsive': 'true',
              })}
        />
      </div>
    </aside>
  )
}
