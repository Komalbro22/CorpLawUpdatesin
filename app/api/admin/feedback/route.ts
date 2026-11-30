import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'
import { verifyAdminOrKey, logApiAudit, getClientIp } from '@/lib/api-key-auth'
import { sanitizeCsvCell, sanitizePostgrestFilter } from '@/lib/security-utils'
import { formatFeedbackItem, normalizeFeedbackStatus } from '@/lib/feedback-status'

export const dynamic = 'force-dynamic'

function attachFeedbackNote(item: any) {
  return item ? formatFeedbackItem(item) : item
}

export async function GET(request: NextRequest) {
  const authCheck = await verifyAdminOrKey(request, 'feedback:read', { allowedRoles: ['admin'] })
  if (!authCheck.success) {
    return authCheck.response
  }

  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || 'all'
    const contextType = searchParams.get('type') || 'all'
    const sentiment = searchParams.get('sentiment') || 'all'
    const search = (searchParams.get('search') || '').trim()
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1)
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20', 10)))
    const offset = searchParams.has('offset')
      ? Math.max(0, parseInt(searchParams.get('offset') || '0', 10))
      : (page - 1) * limit
    const exportCsv = searchParams.get('export') === 'csv'

    // First check reader_feedback table
    const { data: testData, error: testError } = await supabaseAdmin.from('reader_feedback').select('id').limit(1)

    if (!testError) {
      if (exportCsv) {
        const { data: allRows } = await supabaseAdmin
          .from('reader_feedback')
          .select('*')
          .order('created_at', { ascending: false })

        let csv = 'ID,Context Type,Title,URL,Sentiment,Tags,Comment,Editorial Note,User Email,Status,Created At\n'
        for (const rawRow of allRows || []) {
          const r = attachFeedbackNote(rawRow)
          csv += [
            sanitizeCsvCell(r.id),
            sanitizeCsvCell(r.context_type),
            sanitizeCsvCell(r.context_title),
            sanitizeCsvCell(r.context_url),
            sanitizeCsvCell(r.sentiment),
            sanitizeCsvCell((r.tags || []).join('; ')),
            sanitizeCsvCell(r.comment),
            sanitizeCsvCell(r.note),
            sanitizeCsvCell(r.user_email),
            sanitizeCsvCell(r.status),
            sanitizeCsvCell(r.created_at),
          ].join(',') + '\n'
        }

        return new Response(csv, {
          headers: {
            'Content-Type': 'text/csv',
            'Content-Disposition': 'attachment; filename="corplawupdates-feedback.csv"',
          },
        })
      }

      let query = supabaseAdmin.from('reader_feedback').select('*', { count: 'exact' })

      if (status !== 'all') {
        const normalizedStatus = normalizeFeedbackStatus(status)
        if (normalizedStatus === 'pending') {
          query = query.in('status', ['pending', 'unprocessed'])
        } else if (normalizedStatus === 'reviewed') {
          query = query.in('status', ['reviewed', 'processed'])
        } else if (normalizedStatus) {
          query = query.eq('status', normalizedStatus)
        }
      }

      if (contextType !== 'all') {
        query = query.eq('context_type', contextType)
      }

      if (sentiment !== 'all') {
        query = query.eq('sentiment', sentiment)
      }

      if (search) {
        const cleanQ = sanitizePostgrestFilter(search).replace(/[%_\\]/g, '\\$&')
        if (cleanQ) {
          query = query.or(`context_title.ilike.%${cleanQ}%,comment.ilike.%${cleanQ}%,user_email.ilike.%${cleanQ}%`)
        }
      }

      const from = offset
      const to = from + limit - 1

      const { data, count, error } = await query
        .order('created_at', { ascending: false })
        .range(from, to)

      if (error) throw error

      // Calculate stats
      const [
        { count: totalCount },
        { count: posCount },
        { count: negCount },
        { count: pendCount },
        { count: revCount },
        { count: resCount },
      ] = await Promise.all([
        supabaseAdmin.from('reader_feedback').select('*', { count: 'exact', head: true }),
        supabaseAdmin.from('reader_feedback').select('*', { count: 'exact', head: true }).eq('sentiment', 'positive'),
        supabaseAdmin.from('reader_feedback').select('*', { count: 'exact', head: true }).eq('sentiment', 'negative'),
        supabaseAdmin.from('reader_feedback').select('*', { count: 'exact', head: true }).in('status', ['pending', 'unprocessed']),
        supabaseAdmin.from('reader_feedback').select('*', { count: 'exact', head: true }).in('status', ['reviewed', 'processed']),
        supabaseAdmin.from('reader_feedback').select('*', { count: 'exact', head: true }).eq('status', 'resolved'),
      ])

      const formattedItems = (data || []).map(attachFeedbackNote)

      return NextResponse.json({
        items: formattedItems,
        feedback: formattedItems,
        total: count || 0,
        page,
        limit,
        offset,
        stats: {
          total: totalCount || 0,
          positive: posCount || 0,
          negative: negCount || 0,
          pending: pendCount || 0,
          unprocessed: pendCount || 0,
          reviewed: revCount || 0,
          resolved: resCount || 0,
        },
      })
    }

    // Fallback: Read from compliance_suggestions
    let fallbackQuery = supabaseAdmin
      .from('compliance_suggestions')
      .select('*', { count: 'exact' })
      .ilike('compliance_title', '[Feedback:%')

    const from = offset
    const to = from + limit - 1

    const { data: fbRows, count: fbCount, error: fbError } = await fallbackQuery
      .order('created_at', { ascending: false })
      .range(from, to)

    if (fbError) throw fbError

    const items = (fbRows || []).map(r => {
      let parsedCorrection: any = {}
      try {
        parsedCorrection = JSON.parse(r.suggested_correction || '{}')
      } catch {
        // ignore
      }
      return {
        id: r.id,
        context_type: parsedCorrection.context_type || (r.compliance_title.includes('Calculator') ? 'calculator' : 'article'),
        context_title: r.compliance_title.replace(/^\[Feedback:\s*\w+\]\s*/, ''),
        context_url: r.regulation_reference || '/',
        sentiment: parsedCorrection.sentiment || (r.error_field?.includes('negative') ? 'negative' : 'positive'),
        tags: parsedCorrection.tags || [],
        comment: parsedCorrection.comment || r.error_description,
        user_email: r.user_email,
        status: r.status || 'pending',
        created_at: r.created_at,
        note: r.admin_note || null,
      }
    })

    return NextResponse.json({
      items,
      feedback: items,
      total: fbCount || items.length,
      page,
      limit,
      offset,
      stats: {
        total: fbCount || items.length,
        positive: items.filter(i => i.sentiment === 'positive').length,
        negative: items.filter(i => i.sentiment === 'negative').length,
        pending: items.filter(i => i.status === 'pending').length,
        unprocessed: items.filter(i => i.status === 'pending').length,
      },
    })
  } catch (err: any) {
    console.error('Admin feedback fetch error:', err)
    return NextResponse.json({ error: 'Failed to fetch feedback data' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  const authCheck = await verifyAdminOrKey(request, 'feedback:write', { allowedRoles: ['admin'] })
  if (!authCheck.success) {
    return authCheck.response
  }

  const clientIp = getClientIp(request)

  try {
    const { id, status: rawStatus, note } = await request.json()
    if (!id || (rawStatus === undefined && note === undefined)) {
      return NextResponse.json({ error: 'Missing required parameters: id and status or note' }, { status: 400 })
    }

    let status: string | undefined
    if (rawStatus !== undefined) {
      const normalized = normalizeFeedbackStatus(rawStatus)
      if (!normalized) {
        return NextResponse.json(
          { error: 'Invalid status. Allowed values: pending, reviewed, resolved' },
          { status: 400 }
        )
      }
      status = normalized
    }

    // 1. Try reader_feedback first
    const { data: rfItem } = await supabaseAdmin
      .from('reader_feedback')
      .select('id, tags')
      .eq('id', id)
      .maybeSingle()

    if (rfItem) {
      const currentTags: string[] = Array.isArray(rfItem.tags) ? rfItem.tags : []
      let updatedTags = currentTags
      if (note !== undefined) {
        updatedTags = currentTags.filter(t => typeof t !== 'string' || !t.startsWith('note:'))
        if (note && typeof note === 'string' && note.trim()) {
          updatedTags.push(`note:${note.trim()}`)
        }
      }

      const updateFields: Record<string, any> = { tags: updatedTags }
      if (status !== undefined) updateFields.status = status

      const { data: updatedRf, error: primaryError } = await supabaseAdmin
        .from('reader_feedback')
        .update(updateFields)
        .eq('id', id)
        .select()
        .single()

      if (!primaryError && updatedRf) {
        if (authCheck.auth.type === 'api_key') {
          await logApiAudit({
            keyId: authCheck.auth.key.id,
            keyName: authCheck.auth.key.name,
            action: 'feedback:update',
            entityType: 'feedback',
            entityId: id,
            ip: clientIp,
            status: 'success',
            details: { status: updatedRf.status, note },
          })
        }
        return NextResponse.json({ success: true, item: attachFeedbackNote(updatedRf), id, status: updatedRf.status, note: attachFeedbackNote(updatedRf).note })
      }
    }

    // 2. Fallback: update compliance_suggestions
    const { data: csItem } = await supabaseAdmin
      .from('compliance_suggestions')
      .select('id')
      .eq('id', id)
      .maybeSingle()

    if (csItem) {
      const updatePayload: Record<string, any> = { status }
      if (note !== undefined) {
        updatePayload.admin_note = typeof note === 'string' ? note.trim() : null
      }

      const { error: fbError } = await supabaseAdmin
        .from('compliance_suggestions')
        .update(updatePayload)
        .eq('id', id)

      if (fbError) throw fbError

      if (authCheck.auth.type === 'api_key') {
        await logApiAudit({
          keyId: authCheck.auth.key.id,
          keyName: authCheck.auth.key.name,
          action: 'feedback:update',
          entityType: 'feedback',
          entityId: id,
          ip: clientIp,
          status: 'success',
          details: { status, note },
        })
      }

      return NextResponse.json({ success: true, id, status, note: note || null })
    }

    return NextResponse.json({ error: 'Feedback item not found' }, { status: 404 })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const authCheck = await verifyAdminOrKey(request, 'feedback:write', { allowedRoles: ['admin'] })
  if (!authCheck.success) {
    return authCheck.response
  }

  // Hard Security Limit: API keys cannot delete feedback submissions
  if (authCheck.auth.type === 'api_key') {
    return NextResponse.json(
      {
        error: {
          code: 'FORBIDDEN',
          message: 'API keys cannot delete feedback submissions. Deletions are restricted to Super Admin dashboard sessions only.',
        },
      },
      { status: 403 }
    )
  }

  const clientIp = getClientIp(request)

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) {
      return NextResponse.json({ error: 'ID required' }, { status: 400 })
    }

    // Try reader_feedback
    const { error: primaryError } = await supabaseAdmin.from('reader_feedback').delete().eq('id', id)
    if (!primaryError) {
      return NextResponse.json({ success: true })
    }

    // Fallback: delete from compliance_suggestions
    await supabaseAdmin.from('compliance_suggestions').delete().eq('id', id)

    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
