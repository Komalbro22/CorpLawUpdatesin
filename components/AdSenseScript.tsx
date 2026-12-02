'use client'

import Script from 'next/script'
import { usePathname } from 'next/navigation'

export const ADSENSE_CLIENT_ID = 'ca-pub-8821588700198088'

export default function AdSenseScript() {
  const pathname = usePathname()

  // Exclude Google AdSense script from all admin routes
  if (!pathname || pathname.startsWith('/admin')) {
    return null
  }

  return (
    <Script
      id="google-adsense-script"
      strategy="afterInteractive"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}`}
      crossOrigin="anonymous"
    />
  )
}
