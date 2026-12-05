import { supabaseAdmin } from '@/lib/supabase-server'
import type {
  UnifiedDocStatus,
  UnifiedDocType,
  UnifiedDocumentRecord,
} from '@/lib/unified-documents'

export function isDocumentsV2Enabled(): boolean {
  return process.env.USE_DOCUMENTS_V2 === 'true'
}

export interface DocumentCategoryRow {
  id: string
  slug: string
  name: string
  icon: string
  description: string
  sort_order: number
}

export interface DocumentSetItemV2 {
  id: string
  step_number: number
  display_order: number
  step_label: string | null
  timing: string | null
  signatory: string | null
  document: UnifiedDocumentRecord
}

export interface DocumentSetV2 {
  set: UnifiedDocumentRecord
  items: DocumentSetItemV2[]
}

const DOCUMENT_SELECT_COLUMNS = [
  'id',
  'slug',
  'title',
  'short_title',
  'status',
  'doc_type',
  'is_set_member',
  'category_id',
  'signatory',
  'timing',
  'governing_provision',
  'applicable_to',
  'law_as_at',
  'last_verified',
  'version',
  'reviewer_status',
  'reviewer_name',
  'reviewer_date',
  'body_markdown',
  'details_markdown',
  'common_mistakes',
  'faq',
  'seo_title',
  'meta_description',
  'canonical_url',
  'keywords',
  'tags',
  'ai_summary',
  'related_slugs',
  'has_generator',
  'generator_url',
  'legacy_download_route',
  'featured',
  'sort_weight',
  'intro_markdown',
  'checklist',
  'pitfalls',
  'fee_tables_markdown',
  'changelog',
  'created_at',
  'updated_at',
  'published_at',
].join(', ')

function mapV2DocType(rowType: string, hasGenerator: boolean): UnifiedDocType {
  if (rowType === 'set_parent') return 'set'
  if (rowType === 'set_child') return 'spoke'
  if (hasGenerator) return 'generator'
  return 'template'
}

function mapRowToUnified(
  row: any,
  catSlugById: Map<string, string>,
  setSlugByDocId: Map<string, { setSlug: string; stepNumber: number }>
): UnifiedDocumentRecord {
  const catSlug = row.category_id ? catSlugById.get(row.category_id) || 'company_drafts' : 'sets'
  const setRel = setSlugByDocId.get(row.id)
  const docType = mapV2DocType(row.doc_type, Boolean(row.has_generator))
  const setSlug = row.doc_type === 'set_parent' ? row.slug : (setRel?.setSlug ?? null)

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    doc_type: docType,
    status: (row.status as UnifiedDocStatus) || 'published',
    category: catSlug,
    set_slug: setSlug,
    step_number: setRel?.stepNumber ?? null,
    quick_answer: row.ai_summary || '',
    description: row.meta_description || row.ai_summary || '',
    body: row.body_markdown || '',
    details_markdown: row.details_markdown || '',
    has_generator: Boolean(row.has_generator),
    generator_url: row.generator_url || null,
    faqs: Array.isArray(row.faq) ? row.faq : [],
    seo_title: row.seo_title || null,
    seo_description: row.meta_description || null,
    tags: Array.isArray(row.tags) ? row.tags : [],
    governing_section: row.governing_provision || '',
    regulation_reference: null,
    source: null,
    version: row.version || 'v1.0',
    law_as_at: row.law_as_at || '',
    last_verified: row.last_verified || '',
    changelog: Array.isArray(row.changelog) ? row.changelog : [],
    reviewer_name: row.reviewer_name || null,
    reviewer_status: row.reviewer_status === 'signed_off' ? 'signed_off' : 'under_review',
    reviewer_date: row.reviewer_date || null,
    who_signs: row.signatory || null,
    when_filed: row.timing || null,
    common_mistakes: Array.isArray(row.common_mistakes) ? row.common_mistakes : [],
    needs_reverification: false,
    reverification_notes: null,
    docx_url: row.legacy_download_route ? `${row.legacy_download_route}?format=docx` : null,
    pdf_url: row.legacy_download_route ? `${row.legacy_download_route}?format=pdf` : null,
    superseded_files: [],
    usage_count: 0,
    downloads_word: 0,
    downloads_pdf: 0,
    fields: [],
    is_active: row.status === 'published',
    is_free: true,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

export async function listCategoriesV2(): Promise<DocumentCategoryRow[]> {
  const { data, error } = await supabaseAdmin
    .from('document_categories')
    .select('id, slug, name, icon, description, sort_order')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })

  if (error) throw new Error(`listCategoriesV2 failed: ${error.message}`)
  return (data || []) as DocumentCategoryRow[]
}

export async function listDocumentsV2(filters?: {
  type?: string | null
  status?: string | null
  category?: string | null
  search?: string | null
}): Promise<UnifiedDocumentRecord[]> {
  const [cats, docsRes, itemsRes] = await Promise.all([
    listCategoriesV2(),
    supabaseAdmin
      .from('documents')
      .select(DOCUMENT_SELECT_COLUMNS)
      .is('deleted_at', null)
      .order('featured', { ascending: false })
      .order('sort_weight', { ascending: false })
      .order('title', { ascending: true }),
    supabaseAdmin
      .from('document_set_items')
      .select('set_id, document_id, step_number, display_order')
      .order('display_order', { ascending: true }),
  ])

  if (docsRes.error) throw new Error(`listDocumentsV2 failed: ${docsRes.error.message}`)
  if (itemsRes.error) throw new Error(`listDocumentsV2 set items failed: ${itemsRes.error.message}`)

  const catSlugById = new Map(cats.map((c) => [c.id, c.slug]))
  const rows = (docsRes.data || []) as any[]
  const slugById = new Map(rows.map((r) => [r.id, r.slug]))
  const setRelByDocId = new Map<string, { setSlug: string; stepNumber: number }>()

  for (const item of itemsRes.data || []) {
    const setSlug = slugById.get(item.set_id)
    if (setSlug && !setRelByDocId.has(item.document_id)) {
      setRelByDocId.set(item.document_id, { setSlug, stepNumber: item.step_number })
    }
  }

  let mapped = rows.map((r) => mapRowToUnified(r, catSlugById, setRelByDocId))

  if (filters?.status) {
    mapped = mapped.filter((d) => d.status === filters.status)
  }
  if (filters?.type) {
    mapped = mapped.filter((d) => d.doc_type === filters.type)
  }
  if (filters?.category) {
    mapped = mapped.filter((d) => d.category === filters.category)
  }
  if (filters?.search) {
    const q = filters.search.toLowerCase().trim()
    mapped = mapped.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.slug.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q)
    )
  }

  return mapped
}

export async function getDocumentV2(idOrSlug: string): Promise<UnifiedDocumentRecord | null> {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug)
  const query = supabaseAdmin
    .from('documents')
    .select(DOCUMENT_SELECT_COLUMNS)
    .is('deleted_at', null)

  const { data, error } = await (isUuid ? query.eq('id', idOrSlug) : query.eq('slug', idOrSlug)).maybeSingle()
  if (error) throw new Error(`getDocumentV2 failed: ${error.message}`)
  if (!data) return null

  const row = data as any
  const [cats, itemRes] = await Promise.all([
    listCategoriesV2(),
    supabaseAdmin
      .from('document_set_items')
      .select('set_id, step_number')
      .eq('document_id', row.id)
      .limit(1),
  ])

  const catSlugById = new Map(cats.map((c) => [c.id, c.slug]))
  const setRelByDocId = new Map<string, { setSlug: string; stepNumber: number }>()
  if (itemRes.data && itemRes.data[0]) {
    const { data: parent } = await supabaseAdmin
      .from('documents')
      .select('slug')
      .eq('id', itemRes.data[0].set_id)
      .maybeSingle()
    if (parent?.slug) {
      setRelByDocId.set(row.id, { setSlug: parent.slug, stepNumber: itemRes.data[0].step_number })
    }
  }

  return mapRowToUnified(row, catSlugById, setRelByDocId)
}

export async function getDocumentSetV2(setSlug: string): Promise<DocumentSetV2 | null> {
  const setDoc = await getDocumentV2(setSlug)
  if (!setDoc || setDoc.doc_type !== 'set') return null

  const { data: items, error } = await supabaseAdmin
    .from('document_set_items')
    .select('id, document_id, step_number, display_order, step_label, timing, signatory')
    .eq('set_id', setDoc.id)
    .order('display_order', { ascending: true })

  if (error) throw new Error(`getDocumentSetV2 items failed: ${error.message}`)
  if (!items || items.length === 0) return { set: setDoc, items: [] }

  const docIds = items.map((i) => i.document_id)
  const [cats, childDocsRes] = await Promise.all([
    listCategoriesV2(),
    supabaseAdmin
      .from('documents')
      .select(DOCUMENT_SELECT_COLUMNS)
      .in('id', docIds)
      .is('deleted_at', null),
  ])

  if (childDocsRes.error) throw new Error(`getDocumentSetV2 docs failed: ${childDocsRes.error.message}`)

  const catSlugById = new Map(cats.map((c) => [c.id, c.slug]))
  const setRelByDocId = new Map<string, { setSlug: string; stepNumber: number }>()
  for (const item of items) {
    setRelByDocId.set(item.document_id, { setSlug: setDoc.slug, stepNumber: item.step_number })
  }

  const childMap = new Map<string, UnifiedDocumentRecord>()
  for (const row of (childDocsRes.data || []) as any[]) {
    childMap.set(row.id, mapRowToUnified(row, catSlugById, setRelByDocId))
  }

  const orderedItems: DocumentSetItemV2[] = []
  for (const item of items) {
    const child = childMap.get(item.document_id)
    if (child) {
      orderedItems.push({
        id: item.id,
        step_number: item.step_number,
        display_order: item.display_order,
        step_label: item.step_label,
        timing: item.timing,
        signatory: item.signatory,
        document: child,
      })
    }
  }

  return { set: setDoc, items: orderedItems }
}

/**
 * Server-side download/copy event logger (never call on page views).
 */
export async function recordDocumentEventV2(params: {
  documentId?: string | null
  slug: string
  eventType: 'download_docx' | 'download_pdf' | 'download_png' | 'copy' | 'download_zip'
  referrer?: string | null
}): Promise<void> {
  try {
    await supabaseAdmin.from('document_events').insert({
      document_id: params.documentId || null,
      slug: params.slug,
      event_type: params.eventType,
      referrer: params.referrer || null,
    })
  } catch {
    // Non-blocking best-effort logging
  }
}

export async function createDocumentV2(input: Record<string, any>): Promise<UnifiedDocumentRecord> {
  const slug = String(input.slug || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/(^-|-$)+/g, '')
  if (!slug || !input.title) throw new Error('Missing mandatory fields: title and slug')

  const existing = await getDocumentV2(slug)
  if (existing) throw new Error(`Document with slug '${slug}' already exists`)

  const docType =
    input.doc_type === 'set'
      ? 'set_parent'
      : input.doc_type === 'spoke' || input.set_slug
        ? 'set_child'
        : 'single'

  let categoryId: string | null = null
  if (docType !== 'set_parent' && input.category) {
    const cats = await listCategoriesV2()
    categoryId = cats.find((c) => c.slug === input.category)?.id || null
  }

  const status = input.status === 'published' || input.status === 'archived' ? input.status : 'draft'
  const { data: inserted, error } = await supabaseAdmin
    .from('documents')
    .insert({
      slug,
      title: String(input.title).trim(),
      status,
      doc_type: docType,
      is_set_member: docType === 'set_child',
      category_id: categoryId,
      signatory: input.who_signs || null,
      timing: input.when_filed || null,
      governing_provision: input.governing_section || null,
      law_as_at: input.law_as_at || null,
      last_verified: input.last_verified || null,
      version: input.version || 'v1.0',
      reviewer_status: input.reviewer_status === 'signed_off' ? 'signed_off' : 'under_review',
      reviewer_name: input.reviewer_name || null,
      reviewer_date: input.reviewer_date || null,
      body_markdown: input.body || '',
      details_markdown: input.details_markdown || '',
      common_mistakes: Array.isArray(input.common_mistakes) ? input.common_mistakes : [],
      faq: Array.isArray(input.faqs) ? input.faqs : [],
      seo_title: input.seo_title || null,
      meta_description: input.seo_description || input.description || null,
      tags: Array.isArray(input.tags) ? input.tags : [],
      ai_summary: input.quick_answer || '',
      has_generator: input.doc_type === 'generator',
      legacy_download_route: `/api/documents/${slug}/download`,
      published_at: status === 'published' ? new Date().toISOString() : null,
    })
    .select('id, version')
    .single()

  if (error || !inserted) throw new Error(`createDocumentV2 failed: ${error?.message || 'Unknown error'}`)

  if (docType === 'set_child' && input.set_slug) {
    const parent = await getDocumentV2(String(input.set_slug))
    if (parent) {
      const stepNum = Number(input.step_number || 1)
      await supabaseAdmin.from('document_set_items').upsert(
        {
          set_id: parent.id,
          document_id: inserted.id,
          step_number: stepNum,
          display_order: stepNum,
          step_label: String(input.title).trim(),
        },
        { onConflict: 'set_id,document_id' }
      )
    }
  }

  if (status === 'published') {
    await supabaseAdmin.from('document_versions').insert({
      document_id: inserted.id,
      version: inserted.version,
      snapshot: input,
      created_by: 'admin',
    })
  }

  const created = await getDocumentV2(slug)
  if (!created) throw new Error('Created v2 document could not be reloaded')
  return created
}

export async function updateDocumentV2(
  idOrSlug: string,
  patch: Record<string, any>
): Promise<{ document: UnifiedDocumentRecord; oldSlug: string; slugChanged: boolean }> {
  const existing = await getDocumentV2(idOrSlug)
  if (!existing) throw new Error(`Document '${idOrSlug}' not found`)

  const oldSlug = existing.slug
  const updatePayload: Record<string, any> = {}
  let slugChanged = false

  if (patch.slug && patch.slug !== oldSlug) {
    const cleanNew = String(patch.slug).trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/(^-|-$)+/g, '')
    if (!cleanNew) throw new Error('Invalid slug format')
    const collision = await getDocumentV2(cleanNew)
    if (collision && collision.id !== existing.id) throw new Error(`Slug '${cleanNew}' is already in use`)
    updatePayload.slug = cleanNew
    slugChanged = true
  }

  if (patch.title !== undefined) updatePayload.title = String(patch.title).trim()
  if (patch.status !== undefined) {
    updatePayload.status = patch.status
    if (patch.status === 'published') updatePayload.published_at = new Date().toISOString()
  }
  if (patch.body !== undefined) updatePayload.body_markdown = patch.body
  if (patch.details_markdown !== undefined) updatePayload.details_markdown = patch.details_markdown
  if (patch.quick_answer !== undefined) updatePayload.ai_summary = patch.quick_answer
  if (patch.seo_title !== undefined) updatePayload.seo_title = patch.seo_title
  if (patch.seo_description !== undefined) updatePayload.meta_description = patch.seo_description
  if (patch.description !== undefined && patch.seo_description === undefined) updatePayload.meta_description = patch.description
  if (patch.faqs !== undefined) updatePayload.faq = patch.faqs
  if (patch.common_mistakes !== undefined) updatePayload.common_mistakes = patch.common_mistakes
  if (patch.tags !== undefined) updatePayload.tags = patch.tags
  if (patch.governing_section !== undefined) updatePayload.governing_provision = patch.governing_section
  if (patch.who_signs !== undefined) updatePayload.signatory = patch.who_signs
  if (patch.when_filed !== undefined) updatePayload.timing = patch.when_filed
  if (patch.version !== undefined) updatePayload.version = patch.version
  if (patch.law_as_at !== undefined) updatePayload.law_as_at = patch.law_as_at || null
  if (patch.last_verified !== undefined) updatePayload.last_verified = patch.last_verified || null
  if (patch.reviewer_status !== undefined) updatePayload.reviewer_status = patch.reviewer_status
  if (patch.reviewer_name !== undefined) updatePayload.reviewer_name = patch.reviewer_name
  if (patch.reviewer_date !== undefined) updatePayload.reviewer_date = patch.reviewer_date || null

  if (patch.category !== undefined && existing.doc_type !== 'set') {
    const cats = await listCategoriesV2()
    updatePayload.category_id = cats.find((c) => c.slug === patch.category)?.id || null
  }

  if (Object.keys(updatePayload).length > 0) {
    const { error } = await supabaseAdmin.from('documents').update(updatePayload).eq('id', existing.id)
    if (error) throw new Error(`updateDocumentV2 failed: ${error.message}`)
  }

  if (patch.set_slug !== undefined || patch.step_number !== undefined) {
    const targetSetSlug = patch.set_slug ?? existing.set_slug
    if (targetSetSlug) {
      const parent = await getDocumentV2(String(targetSetSlug))
      if (parent) {
        const stepNum = Number(patch.step_number ?? existing.step_number ?? 1)
        await supabaseAdmin.from('document_set_items').upsert(
          {
            set_id: parent.id,
            document_id: existing.id,
            step_number: stepNum,
            display_order: stepNum,
          },
          { onConflict: 'set_id,document_id' }
        )
        await supabaseAdmin.from('documents').update({ doc_type: 'set_child', is_set_member: true }).eq('id', existing.id)
      }
    }
  }

  const updated = await getDocumentV2(updatePayload.slug || oldSlug)
  if (!updated) throw new Error('Updated v2 document could not be reloaded')

  if (patch.status === 'published') {
    await supabaseAdmin.from('document_versions').insert({
      document_id: updated.id,
      version: updated.version,
      snapshot: updated,
      created_by: 'admin',
    })
  }

  return { document: updated, oldSlug, slugChanged }
}

export async function softDeleteDraftV2(id: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from('documents')
    .update({ deleted_at: new Date().toISOString(), status: 'archived' })
    .eq('id', id)
  if (error) throw new Error(`softDeleteDraftV2 failed: ${error.message}`)
}
