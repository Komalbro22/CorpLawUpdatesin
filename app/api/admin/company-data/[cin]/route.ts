import { NextRequest, NextResponse } from 'next/server'
import { requireSuperAdmin } from '@/lib/admin-auth'
import { supabaseDocumentsAdmin } from '@/lib/supabase-documents-server'

export const dynamic = 'force-dynamic'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ cin: string }> }
) {
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  if (!supabaseDocumentsAdmin) {
    return NextResponse.json({ error: 'Documents DB2 client is not configured' }, { status: 503 })
  }

  const { cin } = await params
  const cleanCin = (cin || '').trim().toUpperCase()
  if (!cleanCin) {
    return NextResponse.json({ error: 'CIN is required' }, { status: 400 })
  }

  const { data, error } = await supabaseDocumentsAdmin
    .from('companies_master')
    .select('*')
    .eq('cin', cleanCin)
    .single()

  if (error || !data) {
    return NextResponse.json({ error: 'Company record not found' }, { status: 404 })
  }

  return NextResponse.json({ company: data })
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ cin: string }> }
) {
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  if (!supabaseDocumentsAdmin) {
    return NextResponse.json({ error: 'Documents DB2 client is not configured' }, { status: 503 })
  }

  const { cin } = await params
  const cleanCin = (cin || '').trim().toUpperCase()
  if (!cleanCin) {
    return NextResponse.json({ error: 'CIN is required' }, { status: 400 })
  }

  const body = await req.json().catch(() => ({}))
  const allowedFields = [
    'company_name',
    'company_status',
    'company_class',
    'registered_state',
    'authorised_capital',
    'paid_up_capital',
    'registered_office_address',
    'email',
  ] as const

  const updates: Record<string, any> = {
    is_manually_corrected: true,
    updated_at: new Date().toISOString(),
  }

  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      updates[field] = body[field]
    }
  }

  const { data, error } = await supabaseDocumentsAdmin
    .from('companies_master')
    .update(updates)
    .eq('cin', cleanCin)
    .select('*')
    .single()

  if (error?.code === 'PGRST116' || (!error && !data)) {
    return NextResponse.json({ error: 'Company record not found' }, { status: 404 })
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ company: data })
}
