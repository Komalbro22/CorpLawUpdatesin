import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminOrKey, logApiAudit, getClientIp } from '@/lib/api-key-auth'
import {
  getUnifiedDocument,
  updateUnifiedDocument,
  validateUpdatableDocumentPatch,
  flagAllAffectedDocumentsNeedsReverification,
} from '@/lib/unified-documents'
import { getLegalScheduleItem, updateLegalScheduleItemInDb } from '@/lib/legal-data-schedule'
import { revalidateDocumentMutation } from '@/lib/content-revalidation'
import { submitToIndexNow } from '@/lib/indexnow'

export const dynamic = 'force-dynamic'

interface BulkItemResult {
  target: string
  ok: boolean
  status: number
  error?: string
  document?: any
  scheduleItem?: any
}

async function handleBulk(req: NextRequest) {
  const auth = await verifyAdminOrKey(req, 'documents:write')
  if (!auth.success) return auth.response

  const ip = getClientIp(req)
  const keyId = auth.auth?.type === 'api_key' ? auth.auth?.key?.id : null
  const keyName =
    auth.auth?.type === 'api_key' ? auth.auth?.key?.name : `admin:${(auth.auth?.role || 'admin')}`

  try {
    const body = await req.json()
    const operation: string = body.operation || 'update'

    // Publish / unpublish operations require documents:publish
    if (
      operation === 'publish' ||
      operation === 'unpublish' ||
      body.updates?.status === 'published'
    ) {
      const pubAuth = await verifyAdminOrKey(req, 'documents:publish')
      if (!pubAuth.success) return pubAuth.response
    }

    // 1. Batch legal-value updates (each item requires source_reference)
    if (operation === 'legal_schedule_update') {
      const items = Array.isArray(body.items) ? body.items : []
      if (items.length === 0) {
        return NextResponse.json({ error: 'items array is required' }, { status: 400 })
      }

      const results: BulkItemResult[] = []
      for (const item of items) {
        const target = String(item?.idOrCode || item?.id || item?.code || 'unknown')
        if (
          !item?.source_reference ||
          typeof item.source_reference !== 'string' ||
          item.source_reference.trim().length === 0
        ) {
          results.push({
            target,
            ok: false,
            status: 400,
            error: 'Missing mandatory source_reference for legal value update.',
          })
          continue
        }
        if (!item?.data_value || typeof item.data_value !== 'object') {
          results.push({
            target,
            ok: false,
            status: 400,
            error: 'Missing mandatory data_value object.',
          })
          continue
        }

        try {
          const oldItem = await getLegalScheduleItem(target)
          const updated = await updateLegalScheduleItemInDb(target, {
            data_value: item.data_value,
            source_reference: item.source_reference.trim(),
            label: item.label,
            governing_section: item.governing_section,
          })
          await flagAllAffectedDocumentsNeedsReverification(
            `Bulk legal update ${updated.code}: ${item.source_reference.trim()}`
          )
          await logApiAudit({
            keyId,
            keyName,
            action: 'documents:bulk_legal_schedule_update',
            entityType: 'legal_schedule',
            entityId: updated.code,
            ip,
            status: 'success',
            details: {
              oldValue: oldItem?.data_value || null,
              newValue: item.data_value,
              source_reference: item.source_reference.trim(),
            },
          })
          results.push({ target, ok: true, status: 200, scheduleItem: updated })
        } catch (err: any) {
          results.push({
            target,
            ok: false,
            status: 400,
            error: err.message || 'Schedule update failed',
          })
        }
      }

      const succeeded = results.filter((r) => r.ok).length
      return NextResponse.json({
        ok: true,
        operation,
        total: results.length,
        succeeded,
        failed: results.length - succeeded,
        results,
      })
    }

    // 2. Normalize document batch items (supports { items: [...] } OR { slugs: [...], updates: {...} })
    const rawItems: Array<{ idOrSlug: string; updates: Record<string, any> }> = Array.isArray(
      body.items
    )
      ? body.items.map((it: any) => ({
          idOrSlug: String(it?.idOrSlug || it?.slug || it?.id || ''),
          updates:
            operation === 'publish'
              ? { status: 'published' }
              : operation === 'unpublish'
              ? { status: 'draft' }
              : operation === 'clear_reverification'
              ? {
                  needs_reverification: false,
                  last_verified:
                    it?.last_verified || new Date().toISOString().split('T')[0],
                  ...(it?.reviewer_name ? { reviewer_name: it.reviewer_name } : {}),
                  ...(it?.reviewer_status ? { reviewer_status: it.reviewer_status } : {}),
                }
              : it?.updates || {},
        }))
      : Array.isArray(body.slugs)
      ? body.slugs.map((slug: string) => ({
          idOrSlug: String(slug),
          updates:
            operation === 'publish'
              ? { status: 'published' }
              : operation === 'unpublish'
              ? { status: 'draft' }
              : operation === 'clear_reverification'
              ? {
                  needs_reverification: false,
                  last_verified:
                    body.last_verified || new Date().toISOString().split('T')[0],
                }
              : body.updates || {},
        }))
      : []

    if (rawItems.length === 0) {
      return NextResponse.json(
        { error: 'Provide either items[] or slugs[] with updates' },
        { status: 400 }
      )
    }

    const results: BulkItemResult[] = []
    const publishedUrls: string[] = []

    for (const item of rawItems) {
      const target = item.idOrSlug
      if (!target) {
        results.push({ target: '', ok: false, status: 400, error: 'Missing idOrSlug' })
        continue
      }

      if (item.updates?.status === 'published') {
        const pubAuth = await verifyAdminOrKey(req, 'documents:publish')
        if (!pubAuth.success) {
          results.push({
            target,
            ok: false,
            status: 403,
            error: 'Missing documents:publish scope',
          })
          continue
        }
      }

      try {
        const existing = await getUnifiedDocument(target)
        if (!existing) {
          results.push({
            target,
            ok: false,
            status: 404,
            error: `Document '${target}' not found`,
          })
          continue
        }

        if (operation === 'update' && item.updates) {
          const invalidFields = validateUpdatableDocumentPatch(item.updates)
          if (invalidFields.length > 0) {
            results.push({
              target,
              ok: false,
              status: 400,
              error: `Field(s) cannot be updated or do not exist: ${invalidFields.join(', ')}`,
            })
            continue
          }
        }

        const { document, oldSlug, slugChanged } = await updateUnifiedDocument(
          existing.slug,
          item.updates
        )
        revalidateDocumentMutation(document.slug, slugChanged ? oldSlug : undefined)

        if (item.updates?.status === 'published') {
          publishedUrls.push(`https://www.corplawupdates.in/documents/${document.slug}`)
        }

        await logApiAudit({
          keyId,
          keyName,
          action: `documents:bulk_${operation}`,
          entityType: 'document',
          entityId: document.slug,
          ip,
          status: 'success',
          details: { updatedFields: Object.keys(item.updates || {}) },
        })

        results.push({ target, ok: true, status: 200, document })
      } catch (err: any) {
        await logApiAudit({
          keyId,
          keyName,
          action: `documents:bulk_${operation}`,
          entityType: 'document',
          entityId: target,
          ip,
          status: 'failure',
          details: { error: err.message },
        })
        results.push({
          target,
          ok: false,
          status: 400,
          error: err.message || 'Update failed',
        })
      }
    }

    if (publishedUrls.length > 0) {
      await submitToIndexNow(publishedUrls)
    }

    const succeeded = results.filter((r) => r.ok).length
    return NextResponse.json({
      ok: true,
      operation,
      total: results.length,
      succeeded,
      failed: results.length - succeeded,
      results,
    })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Bulk operation failed' },
      { status: 500 }
    )
  }
}

export async function PATCH(req: NextRequest) {
  return handleBulk(req)
}

export async function POST(req: NextRequest) {
  return handleBulk(req)
}
