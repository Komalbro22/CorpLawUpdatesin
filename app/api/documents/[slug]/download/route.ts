import { NextRequest, NextResponse } from 'next/server'
import { getUnifiedDocument, updateUnifiedDocument } from '@/lib/unified-documents'
import {
  compileUnifiedDocumentDocx,
  compileUnifiedDocumentPdf,
} from '@/lib/doc-generator/unified-document-compiler'
import { supabaseAdmin } from '@/lib/supabase-server'
import { isDocumentsV2Enabled, recordDocumentEventV2 } from '@/lib/documents/v2-repository'
import { prepareSignerRoleTemplate } from '@/lib/documents/fillable-template'

export const dynamic = 'force-dynamic'

const PLACEHOLDER = /{{\s*([A-Za-z0-9_* -]+)\s*}}/g

function normalizeFieldId(value: string) {
  return value.trim().replace(/\*/g, '_').replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').toUpperCase()
}

function escapeTemplateValue(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/\r?\n/g, '<br/>')
}

function resolveDocumentBody(body: string, slug: string, inputValues: Record<string, unknown>) {
  const values: Record<string, string> = {}
  for (const [key, rawValue] of Object.entries(inputValues)) {
    values[normalizeFieldId(key)] = String(rawValue ?? '').trim()
  }
  if (['board-resolution-dividend', 'board-resolution-for-dividend-declaration'].includes(slug)) {
    const interim = /interim/i.test(values.DIVIDEND_TYPE || '')
    values.SECTION_NUMBER = interim ? '123(3)' : '123(1)'
    values.RESOLUTION_TYPE = interim ? 'declares' : 'recommends for approval of shareholders'
  }
  const preparedBody = prepareSignerRoleTemplate(body)
  if (values.CERTIFIER_DESIGNATION) {
    values.CERTIFIER_ID_LABEL = values.CERTIFIER_DESIGNATION === 'Director' ? 'DIN' : 'Membership No.'
  }
  return preparedBody.replace(PLACEHOLDER, (token, rawId: string) => {
    const value = values[normalizeFieldId(rawId)]
    return value ? escapeTemplateValue(value) : token
  })
}

function requiredFieldErrors(fields: any[], values: Record<string, unknown>, slug: string, body: string) {
  const provided = new Set(Object.entries(values).filter(([, value]) => String(value ?? '').trim()).map(([key]) => normalizeFieldId(key)))
  const errors = fields
    .filter(field => field?.required && !(['board-resolution-dividend', 'board-resolution-for-dividend-declaration'].includes(slug) && ['SECTION_NUMBER', 'RESOLUTION_TYPE'].includes(normalizeFieldId(String(field.id)))) && !provided.has(normalizeFieldId(String(field.id))))
    .map(field => String(field.label || field.id || 'Required field'))
  if (body.includes('{{CERTIFIER_DESIGNATION}}')) {
    if (!String(values.CERTIFIER_DESIGNATION || '').trim()) errors.push('Certifying officer role')
    const signerNameToken = body.match(/{{\s*(COMPANY_SECRETARY_NAME|CS_NAME)\s*}}/i)?.[1]
    if (signerNameToken && !provided.has(normalizeFieldId(signerNameToken))) errors.push('Certifying officer name')
  }
  return errors
}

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

    if (PLACEHOLDER.test(doc.body || '')) {
      PLACEHOLDER.lastIndex = 0
      return NextResponse.json(
        { error: 'Complete the document fields on its page before downloading the personalised file.' },
        { status: 400 }
      )
    }

    const bodyText =
      doc.body && doc.body.trim().length > 0
        ? doc.body
        : `${doc.title}\n\n${doc.description}\n\nGoverning Law: ${doc.governing_section || 'Applicable Indian Law'}\n\n[Drafting placeholders can be completed using the interactive generator on CorpLawUpdates.in/documents/${doc.slug}.]`

    const printable = {
      slug: doc.slug,
      title: doc.title,
      version: doc.version || 'v1.0',
      law_as_at: doc.law_as_at || '',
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
          'Cache-Control': 'private, no-store',
        },
      })
    }

    const docxBuffer = await compileUnifiedDocumentDocx(printable)
    return new NextResponse(new Uint8Array(docxBuffer), {
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename="${filename}"`,
          'Cache-Control': 'private, no-store',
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

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    const format = new URL(req.url).searchParams.get('format') === 'pdf' ? 'pdf' : 'docx'
    const contentLength = Number(req.headers.get('content-length') || 0)
    if (contentLength > 200_000) {
      return NextResponse.json({ error: 'The submitted document details are too large.' }, { status: 413 })
    }
    const payload = await req.json().catch(() => null)
    const values = payload?.values
    if (!values || typeof values !== 'object' || Array.isArray(values)) {
      return NextResponse.json({ error: 'Document field values are missing or invalid.' }, { status: 400 })
    }
    const entries = Object.entries(values as Record<string, unknown>)
    if (entries.length > 120 || entries.some(([, value]) => String(value ?? '').length > 20_000)) {
      return NextResponse.json({ error: 'One or more document fields exceed the allowed length.' }, { status: 400 })
    }

    const doc = await getUnifiedDocument(slug)
    if (!doc) return NextResponse.json({ error: `Document '${slug}' not found` }, { status: 404 })
    const preparedBody = prepareSignerRoleTemplate(doc.body || '')
    const missing = requiredFieldErrors(Array.isArray(doc.fields) ? doc.fields : [], values, slug, preparedBody)
    if (missing.length) {
      return NextResponse.json({ error: `Complete required fields: ${missing.slice(0, 5).join(', ')}.` }, { status: 400 })
    }

    const bodyText = doc.body?.trim()
      ? resolveDocumentBody(doc.body, slug, values as Record<string, unknown>)
      : `${doc.title}\n\n${doc.description}\n\nGoverning Law: ${doc.governing_section || 'Applicable Indian Law'}`
    const printable = {
      slug: doc.slug,
      title: doc.title,
      version: doc.version || 'v1.0',
      law_as_at: doc.law_as_at || '',
      governing_section: doc.governing_section,
      body: bodyText,
    }
    const cleanVersion = (doc.version || 'v1.0').replace(/[^a-zA-Z0-9._-]/g, '')
    const filename = `${doc.slug}-${cleanVersion}.${format}`
    const output = format === 'pdf'
      ? await compileUnifiedDocumentPdf(printable)
      : await compileUnifiedDocumentDocx(printable)

    return new NextResponse(new Uint8Array(output), {
      headers: {
        'Content-Type': format === 'pdf'
          ? 'application/pdf'
          : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (error: any) {
    console.error('[Document Personalised Download Error]', error)
    return NextResponse.json({ error: error.message || 'Failed to generate document download' }, { status: 500 })
  }
}
