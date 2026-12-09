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
 * and collapses if AdSense returns unfilled.
 */
export default function AdSlot({
  variant = 'display',
  slot,
  className = '',
}: AdSlotProps) {
  const pathname = usePathname()
  const insRef = useRef<HTMLModElement>(null)
  const resolvedSlot = slot || DEFAULT_SLOTS[variant]
  const [unfilledPath, setUnfilledPath] = useState<string | null>(null)
  const isUnfilled = unfilledPath === pathname

  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin')) return
    const el = insRef.current
    if (!el) return

    const observer = new MutationObserver(() => {
      if (el.getAttribute('data-ad-status') === 'unfilled') {
        setUnfilledPath(pathname)
      }
    })
    observer.observe(el, { attributes: true, attributeFilter: ['data-ad-status'] })

    let pushed = false
    let resizeObserver: ResizeObserver | null = null
    let retryTimer: ReturnType<typeof setTimeout> | null = null

    const tryPush = () => {
      if (pushed) return true
      if (el.offsetWidth > 0 && !el.getAttribute('data-adsbygoogle-status')) {
        pushed = true
        if (retryTimer) {
          clearTimeout(retryTimer)
          retryTimer = null
        }
        resizeObserver?.disconnect()
        try {
          ;(window.adsbygoogle = window.adsbygoogle || []).push({})
        } catch {
          // Ignore ad-blocker or pre-script-load errors silently
        }
        return true
      }
      return false
    }

    const rafId = requestAnimationFrame(() => {
      if (!tryPush()) {
        if (typeof ResizeObserver !== 'undefined') {
          resizeObserver = new ResizeObserver(() => {
            tryPush()
          })
          resizeObserver.observe(el)
        }
        retryTimer = setTimeout(() => tryPush(), 350)
      }
    })

    return () => {
      cancelAnimationFrame(rafId)
      if (retryTimer) clearTimeout(retryTimer)
      resizeObserver?.disconnect()
      observer.disconnect()
    }
  }, [pathname, resolvedSlot])

  if (!pathname || pathname.startsWith('/admin') || isUnfilled) {
    return null
  }

  const isInArticle = variant === 'in-article'

  return (
    <aside
      aria-label="Advertisement"
      className={`print:hidden my-8 rounded-xl border border-border/50 bg-muted/20 p-3 ${isUnfilled ? 'hidden' : ''} ${className}`}
    >
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground text-center mb-1 select-none">
        Advertisement
      </div>
      <div
        style={{ colorScheme: 'light' }}
        className={`w-full overflow-hidden rounded-xl ${
          isInArticle ? 'min-h-[200px]' : 'min-h-[250px]'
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
