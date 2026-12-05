import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminOrKey, logApiAudit, getClientIp } from '@/lib/api-key-auth'
import {
  getUnifiedDocument,
  updateUnifiedDocument,
  validateUpdatableDocumentPatch,
} from '@/lib/unified-documents'
import { supabaseAdmin } from '@/lib/supabase-server'
import { isDocumentsV2Enabled, softDeleteDraftV2 } from '@/lib/documents/v2-repository'
import { revalidateDocumentMutation } from '@/lib/content-revalidation'

export const dynamic = 'force-dynamic'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminOrKey(req, 'documents:read')
  if (!auth.success) return auth.response

  try {
    const { id } = await params
    const document = await getUnifiedDocument(id)
    if (!document) {
      return NextResponse.json({ error: `Document '${id}' not found` }, { status: 404 })
    }
    return NextResponse.json({ document, template: document })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}

async function handleUpdate(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminOrKey(req, 'documents:write')
  if (!auth.success) return auth.response

  const ip = getClientIp(req)
  const { id } = await params

  try {
    const body = await req.json()
    const invalidFields = validateUpdatableDocumentPatch(body)
    if (invalidFields.length > 0) {
      return NextResponse.json(
        { error: `Field(s) cannot be updated or do not exist: ${invalidFields.join(', ')}` },
        { status: 400 }
      )
    }

    const normalized = {
      ...body,
      ...(body.name !== undefined && body.title === undefined ? { title: body.name } : {}),
    }

    // Disallow publishing directly via PATCH if caller lacks documents:publish
    if (normalized.status === 'published') {
      const pubAuth = await verifyAdminOrKey(req, 'documents:publish')
      if (!pubAuth.success) return pubAuth.response
    }

    const { document, oldSlug, slugChanged } = await updateUnifiedDocument(id, normalized)
    try { revalidateDocumentMutation(document.slug, slugChanged ? oldSlug : undefined) } catch {}

    try {
      await logApiAudit({
        keyId: auth.auth?.type === 'api_key' ? auth.auth?.key?.id : null,
        keyName: auth.auth?.type === 'api_key' ? auth.auth?.key?.name : `admin:${(auth.auth?.role || 'admin')}`,
        action: 'documents:update',
        entityType: 'document',
        entityId: document.slug,
        ip,
        status: 'success',
        details: {
          updatedFields: Object.keys(normalized),
          slugChanged,
          ...(slugChanged ? { oldSlug, newSlug: document.slug } : {}),
        },
      })
    } catch {}

    return NextResponse.json({
      document,
      template: document,
      slugChanged,
      ...(slugChanged ? { oldSlug } : {}),
    })
  } catch (error: any) {
    try {
      await logApiAudit({
        keyId: auth.auth?.type === 'api_key' ? auth.auth?.key?.id : null,
        keyName: auth.auth?.type === 'api_key' ? auth.auth?.key?.name : `admin:${(auth.auth?.role || 'admin')}`,
        action: 'documents:update',
        entityType: 'document',
        entityId: id,
        ip,
        status: 'failure',
        details: { error: error?.message || 'Unknown error' },
      })
    } catch {}
    const status = error?.message?.includes('not found')
      ? 404
      : error?.message?.includes('already in use')
      ? 409
      : 400
    return NextResponse.json({ error: error?.message || 'Update failed' }, { status })
  }
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handleUpdate(req, ctx)
}

export async function PUT(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handleUpdate(req, ctx)
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminOrKey(req, 'documents:write')
  if (!auth.success) return auth.response

  const ip = getClientIp(req)
  const { id } = await params

  try {
    const existing = await getUnifiedDocument(id)
    if (!existing) {
      return NextResponse.json({ error: `Document '${id}' not found` }, { status: 404 })
    }

    // §1 hard rule: never hard-delete a published document
    if (existing.status === 'published') {
      return NextResponse.json(
        { error: 'Published documents cannot be hard-deleted. Use POST /archive instead.' },
        { status: 400 }
      )
    }

    if (isDocumentsV2Enabled()) {
      await softDeleteDraftV2(existing.id)
    } else if (
      existing.doc_type !== 'set' &&
      existing.doc_type !== 'spoke' &&
      !existing.id.startsWith('standalone-')
    ) {
      const { error } = await supabaseAdmin
        .from('document_templates')
        .delete()
        .eq('id', existing.id)
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
      await supabaseAdmin.from('site_settings').delete().eq('key', `doc_meta:${existing.slug}`)
    }

    revalidateDocumentMutation(existing.slug)

    await logApiAudit({
      keyId: auth.auth?.type === 'api_key' ? auth.auth?.key?.id : null,
      keyName: auth.auth?.type === 'api_key' ? auth.auth?.key?.name : `admin:${(auth.auth?.role || 'admin')}`,
      action: 'documents:delete_draft',
      entityType: 'document',
      entityId: existing.slug,
      ip,
      status: 'success',
    })

    return NextResponse.json({ ok: true, deleted: existing.slug })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}
