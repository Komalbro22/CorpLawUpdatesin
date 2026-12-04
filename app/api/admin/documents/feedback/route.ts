import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminOrKey, logApiAudit, getClientIp } from '@/lib/api-key-auth'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const auth = await verifyAdminOrKey(req, 'documents:read')
  if (!auth.success) return auth.response

  try {
    const { searchParams } = new URL(req.url)
    const status = searchParams.get('status')
    const slug = searchParams.get('slug')

    let readerQuery = supabaseAdmin
      .from('reader_feedback')
      .select('*')
      .eq('context_type', 'document')
      .order('created_at', { ascending: false })
      .limit(100)

    if (status) readerQuery = readerQuery.eq('status', status)
    if (slug) readerQuery = readerQuery.ilike('context_url', `%${slug}%`)

    let setFeedbackQuery = supabaseAdmin
      .from('document_set_feedback')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100)

    if (status) setFeedbackQuery = setFeedbackQuery.eq('status', status)
    if (slug) setFeedbackQuery = setFeedbackQuery.eq('document_slug', slug)

    const [readerRes, setRes] = await Promise.all([readerQuery, setFeedbackQuery])

    const reports = [
      ...(readerRes.data || []).map((r: any) => ({
        id: r.id,
        source_table: 'reader_feedback',
        slug: r.context_url?.split('/').pop() || null,
        title: r.context_title,
        feedback_type: r.sentiment || r.feedback_type,
        comment: r.comment,
        status: r.status || 'pending',
        admin_notes: r.admin_notes || null,
        created_at: r.created_at,
      })),
      ...(setRes.data || []).map((r: any) => ({
        id: r.id,
        source_table: 'document_set_feedback',
        slug: r.document_slug || r.set_slug,
        title: r.document_slug || r.set_slug,
        feedback_type: r.feedback_type || 'error_report',
        comment: r.comment,
        status: r.status || 'pending',
        admin_notes: r.admin_notes || null,
        created_at: r.created_at,
      })),
    ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

    return NextResponse.json({
      total: reports.length,
      openCount: reports.filter((r) => r.status === 'pending').length,
      reports,
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await verifyAdminOrKey(req, 'documents:write')
  if (!auth.success) return auth.response

  const ip = getClientIp(req)

  try {
    const body = await req.json()
    const { id, status, admin_notes, source_table } = body

    if (!id || !status) {
      return NextResponse.json({ error: 'id and status are required' }, { status: 400 })
    }

    const table = source_table === 'document_set_feedback' ? 'document_set_feedback' : 'reader_feedback'
    const { data, error } = await supabaseAdmin
      .from(table)
      .update({
        status,
        ...(admin_notes !== undefined ? { admin_notes } : {}),
      })
      .eq('id', id)
      .select('*')
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    await logApiAudit({
      keyId: auth.auth?.type === 'api_key' ? auth.auth?.key?.id : null,
      keyName: auth.auth?.type === 'api_key' ? auth.auth?.key?.name : `admin:${(auth.auth?.role || 'admin')}`,
      action: 'documents:feedback_update',
      entityType: 'document_feedback',
      entityId: String(id),
      ip,
      status: 'success',
      details: { table, status },
    })

    return NextResponse.json({ ok: true, report: data })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Update failed' }, { status: 500 })
  }
}
