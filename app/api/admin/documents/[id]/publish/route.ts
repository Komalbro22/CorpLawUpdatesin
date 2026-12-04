import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminOrKey, logApiAudit, getClientIp } from '@/lib/api-key-auth'
import { getUnifiedDocument, updateUnifiedDocument } from '@/lib/unified-documents'
import { revalidateDocumentMutation } from '@/lib/content-revalidation'
import { submitToIndexNow } from '@/lib/indexnow'

export const dynamic = 'force-dynamic'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminOrKey(req, 'documents:publish')
  if (!auth.success) return auth.response

  const ip = getClientIp(req)
  const { id } = await params

  try {
    const existing = await getUnifiedDocument(id)
    if (!existing) {
      return NextResponse.json({ error: `Document '${id}' not found` }, { status: 404 })
    }

    const body = await req.json().catch(() => ({}))
    const action = body.action === 'unpublish' || body.status === 'draft' ? 'unpublish' : 'publish'
    const newStatus = action === 'publish' ? 'published' : 'draft'

    const { document } = await updateUnifiedDocument(existing.slug, { status: newStatus })
    revalidateDocumentMutation(document.slug)

    let indexNowSubmitted = false
    if (newStatus === 'published') {
      indexNowSubmitted = await submitToIndexNow([
        `https://www.corplawupdates.in/documents/${document.slug}`,
      ])
    }

    await logApiAudit({
      keyId: auth.auth?.type === 'api_key' ? auth.auth?.key?.id : null,
      keyName: auth.auth?.type === 'api_key' ? auth.auth?.key?.name : `admin:${(auth.auth?.role || 'admin')}`,
      action: `documents:${action}`,
      entityType: 'document',
      entityId: document.slug,
      ip,
      status: 'success',
      details: { status: newStatus, indexNowSubmitted },
    })

    return NextResponse.json({
      ok: true,
      status: newStatus,
      indexNowSubmitted,
      document,
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Publish failed' }, { status: 500 })
  }
}
