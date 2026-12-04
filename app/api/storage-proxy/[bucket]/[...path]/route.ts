import { NextRequest, NextResponse } from 'next/server'
import { isSafeStoragePath } from '@/lib/security-utils'

export const dynamic = 'force-dynamic'

const ALLOWED_BUCKETS = new Set([
  'article-images',
  'banners',
  'media',
  'newsletter-pdfs',
  'document-assets',
])

const CONTENT_TYPE_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc: 'application/msword',
  html: 'text/html; charset=utf-8',
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ bucket: string; path: string[] }> }
) {
  try {
    const { bucket, path: pathSegments } = await params
    if (!bucket || !ALLOWED_BUCKETS.has(bucket)) {
      return NextResponse.json({ error: 'Invalid storage bucket' }, { status: 400 })
    }

    const filePath = (pathSegments || []).join('/')
    if (!filePath || !isSafeStoragePath(filePath)) {
      return NextResponse.json({ error: 'Invalid storage path' }, { status: 400 })
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    if (!supabaseUrl) {
      return NextResponse.json({ error: 'Storage origin not configured' }, { status: 500 })
    }

    const upstreamUrl = `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${bucket}/${filePath}`
    const upstreamRes = await fetch(upstreamUrl, {
      next: { revalidate: 31536000 },
    })

    if (!upstreamRes.ok) {
      return NextResponse.json(
        { error: 'Storage object not found' },
        { status: upstreamRes.status === 404 ? 404 : 502 }
      )
    }

    const ext = filePath.split('.').pop()?.toLowerCase() || ''
    const contentType =
      upstreamRes.headers.get('content-type') ||
      CONTENT_TYPE_BY_EXT[ext] ||
      'application/octet-stream'

    const buffer = await upstreamRes.arrayBuffer()
    const fileName = filePath.split('/').pop() || 'file'

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `inline; filename="${fileName.replace(/"/g, '')}"`,
        'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (err) {
    console.error('[StorageProxy] Error:', err)
    return NextResponse.json({ error: 'Failed to proxy storage object' }, { status: 500 })
  }
}
