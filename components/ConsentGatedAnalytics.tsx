'use client'

import { useEffect, useRef, Suspense } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

let posthogInstance: any = null

function PostHogPageView(): null {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const lastTrackedPath = useRef<string | null>(null)

  useEffect(() => {
    if (pathname && typeof window !== 'undefined') {
      let url = window.origin + pathname
      const search = searchParams?.toString()
      if (search) {
        url = `${url}?${search}`
      }

      // Avoid double-tracking the initial page view that is already fired inside posthog.init loaded()
      if (lastTrackedPath.current === null) {
        lastTrackedPath.current = url
        return
      }

      if (lastTrackedPath.current !== url && posthogInstance?.__loaded) {
        lastTrackedPath.current = url
        posthogInstance.capture('$pageview', {
          $current_url: url,
        })
      }
    }
  }, [pathname, searchParams])

  return null
}

export default function ConsentGatedAnalytics() {
  useEffect(() => {
    const key =
      process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN ||
      process.env.NEXT_PUBLIC_POSTHOG_KEY ||
      'phc_kfDn2RmaryNTAJGQeg297HsYWhJNkoP3pguJVvrW3kvZ'
    const host =
      process.env.NEXT_PUBLIC_POSTHOG_HOST ||
      'https://us.i.posthog.com'

    if (!key || typeof window === 'undefined') return

    // Respect user cookie consent preference before loading PostHog
    try {
      const rawConsent = localStorage.getItem('clu_cookie_consent_v2')
      if (!rawConsent) return
      const parsed = JSON.parse(rawConsent)
      if (!parsed?.analytics) return
    } catch {
      return
    }

    const initPostHog = async () => {
      try {
        const { default: posthog } = await import('posthog-js')
        posthogInstance = posthog

        posthog.init(key, {
          api_host: host,
          person_profiles: 'identified_only', // Preserves free quota by skipping profile creation for anonymous readers
          capture_pageview: false, // Manual pageview capture in PostHogPageView handles Next.js App Router navigations accurately
          capture_pageleave: true,
          disable_session_recording: true, // Keep OFF for zero performance overhead and 100/100 Core Web Vitals
          disable_surveys: true, // Fix 4: Prevents loading unused 37.8 KiB surveys.js bundle
          autocapture: false, // Web Analytics mode: minimal payload, no DOM click listeners
          persistence: 'localStorage+cookie',
          loaded: (ph: any) => {
            let url = window.origin + window.location.pathname
            if (window.location.search) {
              url += window.location.search
            }
            ph.capture('$pageview', {
              $current_url: url,
            })
          },
        })
      } catch (err) {
        // Analytics failure should never impact site UX
        console.warn('PostHog deferred initialization skipped:', err)
      }
    }

    // Schedule PostHog initialization during browser idle time to keep critical rendering delay near 0
    if ('requestIdleCallback' in window) {
      const idleHandle = (window as any).requestIdleCallback(initPostHog, { timeout: 2500 })
      return () => {
        if ('cancelIdleCallback' in window) {
          (window as any).cancelIdleCallback(idleHandle)
        }
      }
    } else {
      const timer = setTimeout(initPostHog, 1500)
      return () => clearTimeout(timer)
    }
  }, [])

  return (
    <Suspense fallback={null}>
      <PostHogPageView />
    </Suspense>
  )
}
