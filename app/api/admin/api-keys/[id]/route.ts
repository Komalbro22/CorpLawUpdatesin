import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminRole } from '@/lib/admin-auth'
import { revokeApiKey, deleteRevokedApiKey } from '@/lib/api-key-auth'

export const dynamic = 'force-dynamic'

/**
 * DELETE /api/admin/api-keys/[id]
 * Revokes the key immediately, or permanently deletes an already-revoked key when ?permanent=true.
 * Strictly Super Admin session only.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await verifyAdminRole(['admin']))) {
    return NextResponse.json(
      { error: { code: 'FORBIDDEN', message: 'Only Super Admin sessions can revoke or delete API keys.' } },
      { status: 403 }
    )
  }

  try {
    const { id } = await params
    const permanent = new URL(request.url).searchParams.get('permanent') === 'true'

    if (permanent) {
      const result = await deleteRevokedApiKey(id)
      if (!result.ok) {
        if (result.reason === 'not_revoked') {
          return NextResponse.json(
            { error: { code: 'KEY_STILL_ACTIVE', message: 'Revoke the API key before deleting it permanently.' } },
            { status: 400 }
          )
        }
        return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'API key not found' } }, { status: 404 })
      }
      return NextResponse.json({ success: true, message: 'Revoked API key deleted permanently' })
    }

    const success = await revokeApiKey(id)

    if (!success) {
      return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'API key not found' } }, { status: 404 })
    }

    return NextResponse.json({ success: true, message: 'API key revoked immediately' })
  } catch (err: any) {
    return NextResponse.json({ error: { code: 'INTERNAL_ERROR', message: err?.message || 'Failed to revoke key' } }, { status: 500 })
  }
}
