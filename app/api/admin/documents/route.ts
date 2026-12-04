import { NextRequest, NextResponse } from 'next/server'
import {
  verifyAdminOrKey,
  logApiAudit,
  getIdempotentResponse,
  storeIdempotentResponse,
  getClientIp,
} from '@/lib/api-key-auth'
import {
  listUnifiedDocuments,
  createUnifiedDocument,
} from '@/lib/unified-documents'
import { revalidateDocumentMutation } from '@/lib/content-revalidation'
import { submitToIndexNow } from '@/lib/indexnow'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const auth = await verifyAdminOrKey(req, 'documents:read')
  if (!auth.success) return auth.response

  try {
    const { searchParams } = new URL(req.url)
    const type = searchParams.get('type')
    const status = searchParams.get('status')
    const category = searchParams.get('category')
    const search = searchParams.get('search')
    const includeBody = searchParams.get('include_body') === 'true'
    const needsRevParam = searchParams.get('needs_reverification')
    const needs_reverification =
      needsRevParam === 'true' ? true : needsRevParam === 'false' ? false : null

    const documents = await listUnifiedDocuments({
      type,
      status,
      category,
      needs_reverification,
      search,
    })

    const responseDocs = includeBody
      ? documents
      : documents.map(({ body: _body, ...rest }) => rest)

    return NextResponse.json({
      documents: responseDocs,
      templates: responseDocs.filter((d) => d.doc_type === 'template'),
      total: responseDocs.length,
    })
  } catch (error: any) {
    console.error('[Unified Documents GET Error]', error)
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminOrKey(req, 'documents:write')
  if (!auth.success) return auth.response

  const ip = getClientIp(req)
  const idempotencyKey = req.headers.get('idempotency-key')
  const endpoint = 'POST:/api/admin/documents'

  if (idempotencyKey) {
    const cached = await getIdempotentResponse(idempotencyKey, endpoint)
    if (cached.exists) {
      return NextResponse.json(cached.responseBody, { status: cached.statusCode || 201 })
    }
  }

  try {
    const body = await req.json()
    // Normalize Admin UI payload (`name` -> `title`, `template_content` -> `body`)
    const normalized = {
      ...body,
      title: body.title || body.name,
      body: body.body ?? body.template_content ?? '',
    }

    if (!normalized.title || !normalized.slug) {
      return NextResponse.json(
        { error: 'Missing mandatory fields: title (or name) and slug' },
        { status: 400 }
      )
    }

    // Publishing directly on creation requires documents:publish
    if (normalized.status === 'published') {
      const pubAuth = await verifyAdminOrKey(req, 'documents:publish')
      if (!pubAuth.success) return pubAuth.response
    }

    const created = await createUnifiedDocument(normalized)
    try { revalidateDocumentMutation(created.slug) } catch {}

    if (created.status === 'published') {
      try {
        await submitToIndexNow([`https://www.corplawupdates.in/documents/${created.slug}`])
      } catch {}
    }

    try {
      await logApiAudit({
        keyId: auth.auth?.type === 'api_key' ? auth.auth?.key?.id : null,
        keyName: auth.auth?.type === 'api_key' ? auth.auth?.key?.name : `admin:${(auth.auth?.role || 'admin')}`,
        action: 'documents:create',
        entityType: 'document',
        entityId: created.slug,
        ip,
        status: 'success',
        details: { doc_type: created.doc_type, status: created.status },
      })
    } catch {}

    const responseBody = { document: created, template: created }
    if (idempotencyKey) {
      try { await storeIdempotentResponse(idempotencyKey, endpoint, 201, responseBody) } catch {}
    }

    return NextResponse.json(responseBody, { status: 201 })
  } catch (error: any) {
    try {
      await logApiAudit({
        keyId: auth.auth?.type === 'api_key' ? auth.auth?.key?.id : null,
        keyName: auth.auth?.type === 'api_key' ? auth.auth?.key?.name : `admin:${(auth.auth?.role || 'admin')}`,
        action: 'documents:create',
        entityType: 'document',
        ip,
        status: 'failure',
        details: { error: error?.message || 'Unknown error' },
      })
    } catch {}
    const status = error?.message?.includes('already exists') ? 409 : 400
    return NextResponse.json({ error: error?.message || 'Invalid request' }, { status })
  }
}
