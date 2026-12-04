import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminOrKey, logApiAudit, getClientIp } from '@/lib/api-key-auth'
import { getUnifiedDocument, updateUnifiedDocument } from '@/lib/unified-documents'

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

    const body = await req.json().catch(() => ({}))
    const today = new Date().toISOString().split('T')[0]

    const { document } = await updateUnifiedDocument(existing.slug, {
      needs_reverification: false,
      reverification_notes: body.notes || null,
      last_verified: body.last_verified || today,
      ...(body.reviewer_name !== undefined ? { reviewer_name: body.reviewer_name } : {}),
      ...(body.reviewer_status !== undefined ? { reviewer_status: body.reviewer_status } : {}),
      ...(body.reviewer_date !== undefined ? { reviewer_date: body.reviewer_date } : {}),
    })

    await logApiAudit({
      keyId: auth.auth?.type === 'api_key' ? auth.auth?.key?.id : null,
      keyName: auth.auth?.type === 'api_key' ? auth.auth?.key?.name : `admin:${(auth.auth?.role || 'admin')}`,
      action: 'documents:clear_reverification',
      entityType: 'document',
      entityId: document.slug,
      ip,
      status: 'success',
      details: { last_verified: document.last_verified },
    })

    return NextResponse.json({ ok: true, document })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Clear flag failed' }, { status: 500 })
  }
}
