import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminOrKey, logApiAudit, getClientIp } from '@/lib/api-key-auth'
import { getUnifiedDocument, updateUnifiedDocument } from '@/lib/unified-documents'
import { revalidateDocumentMutation } from '@/lib/content-revalidation'

export const dynamic = 'force-dynamic'

export async function POST(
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

    const { document } = await updateUnifiedDocument(existing.slug, { status: 'archived' })
    revalidateDocumentMutation(document.slug)

    await logApiAudit({
      keyId: auth.auth?.type === 'api_key' ? auth.auth?.key?.id : null,
      keyName: auth.auth?.type === 'api_key' ? auth.auth?.key?.name : `admin:${(auth.auth?.role || 'admin')}`,
      action: 'documents:archive',
      entityType: 'document',
      entityId: document.slug,
      ip,
      status: 'success',
    })

    return NextResponse.json({ ok: true, status: 'archived', document })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Archive failed' }, { status: 500 })
  }
}
