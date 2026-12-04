import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminOrKey } from '@/lib/api-key-auth'
import { supabaseAdmin } from '@/lib/supabase-server'
import { listUnifiedDocuments } from '@/lib/unified-documents'
import { sanitizeCsvCell } from '@/lib/security-utils'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const auth = await verifyAdminOrKey(req, 'documents:usage')
  if (!auth.success) {
    const readAuth = await verifyAdminOrKey(req, 'documents:read')
    if (!readAuth.success) return auth.response
  }

  try {
    const { searchParams } = new URL(req.url)
    const format = searchParams.get('format')
    const todayStr = new Date().toISOString().split('T')[0]

    const [docs, setUsageRes] = await Promise.all([
      listUnifiedDocuments(),
      supabaseAdmin.from('document_set_usage').select('*').order('event_date', { ascending: false }),
    ])

    const setUsageRows = setUsageRes.data || []

    if (format === 'csv') {
      let csv = 'Slug,Title,Type,Usage Count,Word Downloads,PDF Downloads,Last Verified,Needs Reverification\n'
      for (const d of docs) {
        csv +=
          [
            sanitizeCsvCell(d.slug),
            sanitizeCsvCell(d.title),
            sanitizeCsvCell(d.doc_type),
            sanitizeCsvCell(d.usage_count),
            sanitizeCsvCell(d.downloads_word),
            sanitizeCsvCell(d.downloads_pdf),
            sanitizeCsvCell(d.last_verified),
            sanitizeCsvCell(d.needs_reverification),
          ].join(',') + '\n'
      }
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="documents-usage-${todayStr}.csv"`,
        },
      })
    }

    const sortedByUsage = [...docs]
      .sort((a, b) => b.usage_count - a.usage_count)
      .map((d) => ({
        slug: d.slug,
        title: d.title,
        doc_type: d.doc_type,
        status: d.status,
        usage_count: d.usage_count,
        downloads_word: d.downloads_word,
        downloads_pdf: d.downloads_pdf,
        last_verified: d.last_verified,
        needs_reverification: d.needs_reverification,
      }))

    return NextResponse.json({
      totalDocuments: docs.length,
      totalUsageEvents: docs.reduce((sum, d) => sum + d.usage_count, 0),
      documents: sortedByUsage,
      setUsageEvents: setUsageRows.slice(0, 100),
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}
