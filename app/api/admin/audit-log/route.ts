import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'
import { verifyAdminOrKey } from '@/lib/api-key-auth'
import { verifyAdminRole } from '@/lib/admin-auth'

export const dynamic = 'force-dynamic'

/**
 * GET /api/admin/audit-log
 * List audit log records. Requires `audit:read` scope or admin session.
 */
export async function GET(request: NextRequest) {
  const authCheck = await verifyAdminOrKey(request, 'audit:read', { allowedRoles: ['admin'] })
  if (!authCheck.success) {
    return authCheck.response
  }

  try {
    const { searchParams } = new URL(request.url)
    const keyName = searchParams.get('key')
    const action = searchParams.get('action')
    const entityType = searchParams.get('entity')
    const status = searchParams.get('status')
    const fromDate = searchParams.get('from')
    const toDate = searchParams.get('to')
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)))
    const offset = Math.max(0, parseInt(searchParams.get('offset') || '0', 10))

    let query = supabaseAdmin
      .from('api_audit_log')
      .select('id, key_name, action, entity_type, entity_id, ip_address, status, details, timestamp', { count: 'exact' })

    if (keyName) {
      query = query.ilike('key_name', `%${keyName}%`)
    }
    if (action) {
      query = query.eq('action', action)
    }
    if (entityType) {
      query = query.eq('entity_type', entityType)
    }
    if (status) {
      query = query.eq('status', status)
    }
    if (fromDate) {
      query = query.gte('timestamp', fromDate)
    }
    if (toDate) {
      query = query.lte('timestamp', toDate)
    }

    query = query.order('timestamp', { ascending: false }).range(offset, offset + limit - 1)

    const { data: logs, count, error } = await query
    if (error) throw error

    return NextResponse.json({
      items: logs || [],
      total: count || 0,
      limit,
      offset,
    })
  } catch (err: any) {
    return NextResponse.json({ error: { code: 'INTERNAL_ERROR', message: err?.message || 'Failed to fetch audit log' } }, { status: 500 })
  }
}

/**
 * DELETE /api/admin/audit-log
 * Permanently purge old audit log entries (?olderThanDays=30) or logs for a specific key (?key=test ai).
 * Strictly restricted to Super Admin cookie sessions (API keys can NEVER erase audit logs).
 */
export async function DELETE(request: NextRequest) {
  if (!(await verifyAdminRole(['admin']))) {
    return NextResponse.json(
      { error: { code: 'FORBIDDEN', message: 'Only Super Admin sessions can purge audit logs.' } },
      { status: 403 }
    )
  }

  try {
    const { searchParams } = new URL(request.url)
    const olderThanDaysRaw = searchParams.get('olderThanDays')
    const keyName = (searchParams.get('key') || '').trim()

    if (!olderThanDaysRaw && !keyName) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Provide olderThanDays (e.g. 30) or key name to purge.' } },
        { status: 400 }
      )
    }

    let query = supabaseAdmin.from('api_audit_log').delete({ count: 'exact' })

    if (olderThanDaysRaw) {
      const days = parseInt(olderThanDaysRaw, 10)
      if (!Number.isFinite(days) || days < 1) {
        return NextResponse.json(
          { error: { code: 'VALIDATION_ERROR', message: 'olderThanDays must be a positive integer (>= 1).' } },
          { status: 400 }
        )
      }
      const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
      query = query.lt('timestamp', cutoff)
    }

    if (keyName) {
      query = query.eq('key_name', keyName)
    }

    const { count, error } = await query
    if (error) throw error

    return NextResponse.json({
      success: true,
      deletedCount: count || 0,
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: err?.message || 'Failed to purge audit logs' } },
      { status: 500 }
    )
  }
}
