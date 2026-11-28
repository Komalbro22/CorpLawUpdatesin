import { NextRequest, NextResponse } from 'next/server'
import sharp from 'sharp'
import { detectImageMagicBytes } from '@/lib/security-utils'

// Explicitly pinned image hostnames to prevent open-proxy / SSRF abuse
const ALLOWED_HOSTS = new Set<string>([
  'i.ibb.co',
  'images.unsplash.com',
  'fcosrsznbxedischtbwe.supabase.co',
  'igglydprjtptmkzvfngg.supabase.co',
])

function addHostFromEnv(urlStr: string | undefined) {
  if (!urlStr) return
  try {
    ALLOWED_HOSTS.add(new URL(urlStr).hostname.toLowerCase())
  } catch {
    // ignore malformed env URL
  }
}

addHostFromEnv(process.env.NEXT_PUBLIC_SUPABASE_URL)
addHostFromEnv(process.env.NEXT_PUBLIC_SUPABASE_DOCUMENTS_URL)

function isAllowedHost(hostname: string): boolean {
  return ALLOWED_HOSTS.has(hostname.toLowerCase())
}

const ALLOWED_FALLBACK_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
])

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const targetUrl = searchParams.get('url')
  const widthParam = searchParams.get('w')

  if (!targetUrl) {
    return NextResponse.json({ error: 'Missing url parameter' }, { status: 400 })
  }

  try {
    const parsed = new URL(targetUrl)

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return NextResponse.json({ error: 'Invalid protocol' }, { status: 400 })
    }

    if (!isAllowedHost(parsed.hostname)) {
      return NextResponse.json({ error: 'Domain not allowed' }, { status: 403 })
    }

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 6000)

    const response = await fetch(targetUrl, {
      signal: controller.signal,
      redirect: 'manual',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
    })
    clearTimeout(timeout)

    // Reject redirects (prevent open-redirect SSRF bypass) or upstream errors
    if (response.status >= 300 || !response.ok) {
      return NextResponse.redirect(new URL('/images/og-default.png', request.url))
    }

    const rawContentType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
    const imageBuffer = Buffer.from(await response.arrayBuffer())

    // Never pass through raw SVG or non-image HTML/text responses on app origin
    if (rawContentType.includes('svg') || rawContentType.startsWith('text/')) {
      return NextResponse.json({ error: 'Unsupported media type' }, { status: 415 })
    }

    const detected = detectImageMagicBytes(imageBuffer)
    if (!detected && !ALLOWED_FALLBACK_MIME.has(rawContentType)) {
      return NextResponse.json({ error: 'Unsupported image format' }, { status: 415 })
    }

    // Target width: default 420 for card thumbnails, max clamped between 100 and 1200
    let targetWidth = 420
    if (widthParam) {
      const parsedW = parseInt(widthParam, 10)
      if (!isNaN(parsedW) && parsedW >= 100 && parsedW <= 1200) {
        targetWidth = parsedW
      }
    }

    // Modern format WebP optimization with sharp (quality 75, effort 5 for ideal weight vs fidelity)
    try {
      const optimizedBuffer = await sharp(imageBuffer)
        .resize({ width: targetWidth, withoutEnlargement: true })
        .webp({ quality: 75, effort: 5 })
        .toBuffer()

      return new Response(optimizedBuffer, {
        status: 200,
        headers: {
          'Content-Type': 'image/webp',
          'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable',
          'X-Content-Type-Options': 'nosniff',
          'Vary': 'Accept',
        },
      })
    } catch {
      // Only return verified raster image MIME — never echo arbitrary upstream Content-Type
      if (!detected) {
        return NextResponse.redirect(new URL('/images/og-default.png', request.url))
      }
      return new Response(imageBuffer, {
        status: 200,
        headers: {
          'Content-Type': detected.mime,
          'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable',
          'X-Content-Type-Options': 'nosniff',
        },
      })
    }
  } catch {
    return NextResponse.redirect(new URL('/images/og-default.png', request.url))
  }
}
