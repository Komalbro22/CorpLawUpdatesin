import { NextRequest, NextResponse } from 'next/server'
import { getUnifiedDocument, updateUnifiedDocument } from '@/lib/unified-documents'
import {
  compileUnifiedDocumentDocx,
  compileUnifiedDocumentPdf,
} from '@/lib/doc-generator/unified-document-compiler'
import { supabaseAdmin } from '@/lib/supabase-server'
import { isDocumentsV2Enabled, recordDocumentEventV2 } from '@/lib/documents/v2-repository'

export const dynamic = 'force-dynamic'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    const { searchParams } = new URL(req.url)
    const format = searchParams.get('format') === 'pdf' ? 'pdf' : 'docx'

    const doc = await getUnifiedDocument(slug)
    if (!doc) {
      return NextResponse.json({ error: `Document '${slug}' not found` }, { status: 404 })
    }

    const bodyText =
      doc.body && doc.body.trim().length > 0
        ? doc.body
        : `${doc.title}\n\n${doc.description}\n\nGoverning Law: ${doc.governing_section || 'Applicable Indian Law'}\n\n[Drafting placeholders can be completed using the interactive generator on CorpLawUpdates.in/documents/${doc.slug}.]`

    const printable = {
      slug: doc.slug,
      title: doc.title,
      version: doc.version || 'v1.0',
      law_as_at: doc.law_as_at || '2026-12-04',
      governing_section: doc.governing_section,
      body: bodyText,
    }

    const cleanVersion = (doc.version || 'v1.0').replace(/[^a-zA-Z0-9._-]/g, '')
    const filename = `${doc.slug}-${cleanVersion}.${format}`

    // Non-blocking download usage tracking
    ;(async () => {
      try {
        if (isDocumentsV2Enabled()) {
          await recordDocumentEventV2({
            documentId: doc.id,
            slug: doc.slug,
            eventType: format === 'pdf' ? 'download_pdf' : 'download_docx',
            referrer: req.headers.get('referer'),
          })
          return
        }
        await updateUnifiedDocument(doc.slug, {
          ...(format === 'docx'
            ? { downloads_word: (doc.downloads_word || 0) + 1 }
            : { downloads_pdf: (doc.downloads_pdf || 0) + 1 }),
        })
        if (!doc.id.startsWith('standalone-') && doc.doc_type === 'template') {
          await supabaseAdmin
            .from('document_templates')
            .update({ usage_count: (doc.usage_count || 0) + 1 })
            .eq('id', doc.id)
        }
      } catch {
        // Best-effort tracking
      }
    })()

    if (format === 'pdf') {
      const pdfBuffer = await compileUnifiedDocumentPdf(printable)
      return new NextResponse(new Uint8Array(pdfBuffer), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
        },
      })
    }

    const docxBuffer = await compileUnifiedDocumentDocx(printable)
    return new NextResponse(new Uint8Array(docxBuffer), {
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      },
    })
  } catch (error: any) {
    console.error('[Document Download Error]', error)
    return NextResponse.json(
      { error: error.message || 'Failed to generate document download' },
      { status: 500 }
    )
  }
}
