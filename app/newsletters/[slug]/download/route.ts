import { NextRequest, NextResponse } from 'next/server'
import { getNewsletterPdfBySlug, incrementNewsletterDownloadCount } from '@/lib/newsletter-pdfs'

export const dynamic = 'force-dynamic'

/**
 * GET /newsletters/[slug]/download
 * Branded download route for weekly briefing PDFs.
 * 302-redirects to the public Supabase storage URL with a cache-busting timestamp.
 * Increments download_count on each request.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    if (!slug) {
      return NextResponse.redirect(new URL('/newsletters', request.url), 302)
    }

    const { data: record, error } = await getNewsletterPdfBySlug(slug)

    if (error || !record || !record.direct_storage_url) {
      return NextResponse.redirect(new URL('/newsletters?not_found=1', request.url), 302)
    }

    // Increment download/view count in the background (fire-and-forget)
    incrementNewsletterDownloadCount(record.id).catch(() => {})

    // 302 Redirect to the Cloudflare-cached storage proxy URL.
    const proxyUrl = record.direct_storage_url.startsWith('http')
      ? record.direct_storage_url
      : new URL(record.direct_storage_url, request.url).toString()

    return NextResponse.redirect(proxyUrl, {
      status: 302,
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
      },
    })
  } catch (err: any) {
    console.error('[NewsletterDownload] Error redirecting to PDF:', err)
    return NextResponse.redirect(new URL('/newsletters', request.url), 302)
  }
}
