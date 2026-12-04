import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminOrKey } from '@/lib/api-key-auth'
import { getAllLegalScheduleItems } from '@/lib/legal-data-schedule'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const auth = await verifyAdminOrKey(req, 'documents:read')
  if (!auth.success) return auth.response

  try {
    const items = await getAllLegalScheduleItems()
    return NextResponse.json({ schedule: items, total: items.length })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}
