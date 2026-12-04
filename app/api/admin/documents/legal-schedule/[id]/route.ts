import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminOrKey, logApiAudit, getClientIp } from '@/lib/api-key-auth'
import { getLegalScheduleItem, updateLegalScheduleItemInDb } from '@/lib/legal-data-schedule'
import { flagAllAffectedDocumentsNeedsReverification } from '@/lib/unified-documents'

export const dynamic = 'force-dynamic'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminOrKey(req, 'documents:write')
  if (!auth.success) return auth.response

  const ip = getClientIp(req)
  const { id } = await params

  try {
    const body = await req.json()
    const { data_value, source_reference, label, governing_section } = body

    if (!source_reference || typeof source_reference !== 'string' || source_reference.trim().length === 0) {
      return NextResponse.json(
        {
          error:
            'Mandatory field missing: source_reference (instrument/notification) is required for every legal value update.',
        },
        { status: 400 }
      )
    }

    if (!data_value || typeof data_value !== 'object') {
      return NextResponse.json(
        { error: 'Mandatory field missing or invalid: data_value object is required.' },
        { status: 400 }
      )
    }

    const oldItem = await getLegalScheduleItem(id)
    const updated = await updateLegalScheduleItemInDb(id, {
      data_value,
      source_reference: source_reference.trim(),
      label,
      governing_section,
    })

    const noteText = `Schedule item ${updated.code} ('${updated.label}') updated. Old: ${JSON.stringify(oldItem?.data_value || {})} -> New: ${JSON.stringify(data_value)}. Instrument: ${source_reference.trim()}`
    const flaggedCount = await flagAllAffectedDocumentsNeedsReverification(noteText)

    await logApiAudit({
      keyId: auth.auth?.type === 'api_key' ? auth.auth?.key?.id : null,
      keyName: auth.auth?.type === 'api_key' ? auth.auth?.key?.name : `admin:${(auth.auth?.role || 'admin')}`,
      action: 'documents:legal_schedule_update',
      entityType: 'legal_schedule',
      entityId: updated.code,
      ip,
      status: 'success',
      details: {
        oldValue: oldItem?.data_value || null,
        newValue: data_value,
        source_reference: source_reference.trim(),
        flaggedDocumentsCount: flaggedCount,
      },
    })

    return NextResponse.json({
      ok: true,
      scheduleItem: updated,
      flaggedDocumentsCount: flaggedCount,
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Update failed' }, { status: 500 })
  }
}
