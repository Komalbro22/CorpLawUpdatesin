import { supabaseAdmin } from '@/lib/supabase-server'
import {
  listAllDocumentSets,
  getDocumentSet,
  updateDocumentSetInDb,
} from '@/lib/document-sets-data'
import {
  DIRECTOR_APPOINTMENT_SET_SEED,
  DOCUMENT_SET_DOCUMENTS_SEED,
} from '@/data/director-appointment-seed'
import {
  isDocumentsV2Enabled,
  listDocumentsV2,
  getDocumentV2,
  createDocumentV2,
  updateDocumentV2,
} from '@/lib/documents/v2-repository'

export type UnifiedDocType = 'set' | 'spoke' | 'standalone' | 'generator' | 'template'
export type UnifiedDocStatus = 'draft' | 'published' | 'under_review' | 'archived' | 'superseded'

export interface UnifiedDocumentRecord {
  id: string
  slug: string
  title: string
  doc_type: UnifiedDocType
  status: UnifiedDocStatus
  category: string
  set_slug: string | null
  step_number: number | null
  quick_answer: string
  description: string
  body: string
  details_markdown?: string
  has_generator?: boolean
  generator_url?: string | null
  faqs: Array<{ question: string; answer: string }>
  seo_title: string | null
  seo_description: string | null
  tags: string[]
  governing_section: string
  regulation_reference: string | null
  source: string | null
  version: string
  law_as_at: string
  last_verified: string
  changelog: Array<{ version: string; change_date: string; change_note: string; instrument_reference?: string }>
  reviewer_name: string | null
  reviewer_status: 'under_review' | 'signed_off'
  reviewer_date: string | null
  who_signs: string | null
  when_filed: string | null
  common_mistakes: Array<{ mistake: string; consequence: string; correction: string }>
  needs_reverification: boolean
  reverification_notes: string | null
  docx_url: string | null
  pdf_url: string | null
  superseded_files: Array<{ version: string; url: string; replaced_at: string }>
  usage_count: number
  downloads_word: number
  downloads_pdf: number
  fields: any[]
  is_active: boolean
  is_free: boolean
  created_at: string
  updated_at: string
}

interface StandaloneSeedDef {
  slug: string
  title: string
  doc_type: 'standalone' | 'generator'
  category: string
  governing_section: string
  description: string
}

/**
 * Registry of all dedicated App Router standalone & generator document pages.
 * Keeps every existing document URL reachable via the Unified Documents API.
 */
export const STANDALONE_DOCUMENT_CATALOG: StandaloneSeedDef[] = [
  {
    slug: 'board-resolution-for-dividend-declaration',
    title: 'Board Resolution for Dividend Declaration',
    doc_type: 'standalone',
    category: 'board_resolution',
    governing_section: 'Section 123, Companies Act, 2013',
    description: 'Board resolution for recommending final dividend or declaring interim dividend under Section 123 of the Companies Act, 2013.',
  },
  {
    slug: 'employment-agreement',
    title: 'Employment Agreement',
    doc_type: 'standalone',
    category: 'agreements',
    governing_section: 'Indian Contract Act, 1872 & Labour Codes',
    description: 'Standard corporate employment contract covering role, compensation, confidentiality, IP assignment, and termination.',
  },
  {
    slug: 'bank-guarantee',
    title: 'Bank Guarantee Format',
    doc_type: 'generator',
    category: 'banking_finance',
    governing_section: 'Section 126, Indian Contract Act, 1872',
    description: 'Financial and performance bank guarantee draft for commercial and government tender security.',
  },
  {
    slug: 'board-resolution-bank-loan',
    title: 'Board Resolution for Bank Loan & Credit Facilities',
    doc_type: 'generator',
    category: 'board_resolution',
    governing_section: 'Section 179(3)(d) & Section 180(1)(c), Companies Act, 2013',
    description: 'Board resolution authorising availing term loans, working capital limits, and execution of loan security documents.',
  },
  {
    slug: 'board-resolution-registered-office-change',
    title: 'Board Resolution for Registered Office Change',
    doc_type: 'generator',
    category: 'board_resolution',
    governing_section: 'Section 12, Companies Act, 2013 & Form INC-22',
    description: 'Board resolution for shifting the registered office of a company within local limits or same city.',
  },
  {
    slug: 'equitable-mortgage-deed',
    title: 'Memorandum of Deposit of Title Deeds (Equitable Mortgage)',
    doc_type: 'generator',
    category: 'real_estate',
    governing_section: 'Section 58(f), Transfer of Property Act, 1882',
    description: 'Equitable mortgage memorandum recording deposit of immovable property title deeds for credit facilities.',
  },
  {
    slug: 'general-power-of-attorney',
    title: 'General Power of Attorney (GPA)',
    doc_type: 'generator',
    category: 'agreements',
    governing_section: 'Powers of Attorney Act, 1882',
    description: 'General Power of Attorney authorising an attorney-in-fact to execute legal, banking, and property acts.',
  },
  {
    slug: 'lease-agreement',
    title: 'Commercial & Residential Lease Agreement',
    doc_type: 'generator',
    category: 'real_estate',
    governing_section: 'Section 105–117, Transfer of Property Act, 1882',
    description: 'Lease and rent agreement covering tenure, rent escalation, security deposit, lock-in period, and termination.',
  },
  {
    slug: 'memorandum-of-understanding',
    title: 'Memorandum of Understanding (MoU)',
    doc_type: 'generator',
    category: 'commercial_contracts',
    governing_section: 'Indian Contract Act, 1872',
    description: 'Pre-contractual MoU capturing commercial intent, deliverables, confidentiality, and exclusivity.',
  },
  {
    slug: 'non-disclosure-agreement',
    title: 'Non-Disclosure Agreement (NDA)',
    doc_type: 'generator',
    category: 'commercial_contracts',
    governing_section: 'Section 27 & Section 73, Indian Contract Act, 1872',
    description: 'Mutual and unilateral NDA protecting confidential business, technical, and financial information.',
  },
  {
    slug: 'partnership-deed',
    title: 'Partnership Deed',
    doc_type: 'generator',
    category: 'agreements',
    governing_section: 'Indian Partnership Act, 1932',
    description: 'Comprehensive partnership deed defining capital contribution, profit-sharing ratio, partner duties, and dissolution.',
  },
  {
    slug: 'service-level-agreement',
    title: 'Service Level Agreement (SLA)',
    doc_type: 'generator',
    category: 'commercial_contracts',
    governing_section: 'Indian Contract Act, 1872',
    description: 'Enterprise Service Level Agreement defining uptime metrics, response SLAs, service credits, and indemnity.',
  },
  {
    slug: 'share-transfer-deed',
    title: 'Share Transfer Deed (Form SH-4)',
    doc_type: 'generator',
    category: 'company_drafts',
    governing_section: 'Section 56, Companies Act, 2013 & Rule 11, Share Capital Rules',
    description: 'Statutory Form SH-4 instrument of transfer for physical or unlisted shares of an Indian company.',
  },
]

const DOC_META_PREFIX = 'doc_meta:'
const DOC_REDIRECT_PREFIX = 'doc_redirect:'

async function getMetaMap(slugs?: string[]): Promise<Record<string, Record<string, any>>> {
  const map: Record<string, Record<string, any>> = {}
  try {
    let query = supabaseAdmin
      .from('site_settings')
      .select('key, value')
      .like('key', `${DOC_META_PREFIX}%`)

    if (slugs && slugs.length > 0 && slugs.length <= 25) {
      query = supabaseAdmin
        .from('site_settings')
        .select('key, value')
        .in('key', slugs.map((s) => `${DOC_META_PREFIX}${s}`))
    }

    const { data } = await query
    for (const row of data || []) {
      const slug = String(row.key).slice(DOC_META_PREFIX.length)
      try {
        map[slug] = JSON.parse(row.value || '{}')
      } catch {
        map[slug] = {}
      }
    }
  } catch {
    // Non-blocking fallback
  }
  return map
}

async function saveDocMeta(slug: string, patch: Record<string, any>): Promise<Record<string, any>> {
  const existingMap = await getMetaMap([slug])
  const merged = { ...(existingMap[slug] || {}), ...patch, updated_at: new Date().toISOString() }
  await supabaseAdmin
    .from('site_settings')
    .upsert({ key: `${DOC_META_PREFIX}${slug}`, value: JSON.stringify(merged) }, { onConflict: 'key' })
  return merged
}

export async function recordDocumentSlugRedirect(oldSlug: string, newSlug: string): Promise<void> {
  if (!oldSlug || !newSlug || oldSlug === newSlug) return
  try {
    await supabaseAdmin
      .from('site_settings')
      .upsert({ key: `${DOC_REDIRECT_PREFIX}${oldSlug}`, value: newSlug }, { onConflict: 'key' })
  } catch {
    // Best-effort
  }
}

export async function getDocumentSlugRedirect(oldSlug: string): Promise<string | null> {
  try {
    const { data } = await supabaseAdmin
      .from('site_settings')
      .select('value')
      .eq('key', `${DOC_REDIRECT_PREFIX}${oldSlug}`)
      .maybeSingle()
    return data?.value || null
  } catch {
    return null
  }
}

function mapTemplateRowToUnified(row: any, meta: Record<string, any> = {}): UnifiedDocumentRecord {
  const slug = row.slug
  return {
    id: row.id,
    slug,
    title: meta.title || row.name || slug,
    doc_type: (meta.doc_type as UnifiedDocType) || 'template',
    status: (meta.status as UnifiedDocStatus) || (row.is_active === false ? 'archived' : 'published'),
    category: meta.category || row.category || 'company_drafts',
    set_slug: meta.set_slug || null,
    step_number: meta.step_number ?? null,
    quick_answer: meta.quick_answer || '',
    description: row.description || meta.description || '',
    body: meta.body || row.template_content || '',
    details_markdown: meta.details_markdown || '',
    faqs: Array.isArray(meta.faqs) ? meta.faqs : [],
    seo_title: meta.seo_title || null,
    seo_description: meta.seo_description || null,
    tags: Array.isArray(row.tags) ? row.tags : Array.isArray(meta.tags) ? meta.tags : [],
    governing_section: meta.governing_section || row.regulation_reference || '',
    regulation_reference: row.regulation_reference || meta.regulation_reference || null,
    source: row.source || meta.source || null,
    version: meta.version || 'v1.0',
    law_as_at: meta.law_as_at || row.last_verified || '2026-12-04',
    last_verified: row.last_verified || meta.last_verified || '2026-12-04',
    changelog: Array.isArray(meta.changelog) ? meta.changelog : [],
    reviewer_name: meta.reviewer_name || null,
    reviewer_status: meta.reviewer_status === 'signed_off' ? 'signed_off' : 'under_review',
    reviewer_date: meta.reviewer_date || null,
    who_signs: meta.who_signs || null,
    when_filed: meta.when_filed || null,
    common_mistakes: Array.isArray(meta.common_mistakes) ? meta.common_mistakes : [],
    needs_reverification: Boolean(meta.needs_reverification),
    reverification_notes: meta.reverification_notes || null,
    docx_url: meta.docx_url || null,
    pdf_url: meta.pdf_url || null,
    superseded_files: Array.isArray(meta.superseded_files) ? meta.superseded_files : [],
    usage_count: Number(row.usage_count || 0),
    downloads_word: Number(meta.downloads_word || 0),
    downloads_pdf: Number(meta.downloads_pdf || 0),
    fields: Array.isArray(row.fields) ? row.fields : [],
    is_active: row.is_active !== false,
    is_free: row.is_free !== false,
    created_at: row.created_at || new Date().toISOString(),
    updated_at: meta.updated_at || row.updated_at || new Date().toISOString(),
  }
}

export async function listUnifiedDocuments(filters?: {
  type?: string | null
  status?: string | null
  category?: string | null
  needs_reverification?: boolean | null
  search?: string | null
}): Promise<UnifiedDocumentRecord[]> {
  if (isDocumentsV2Enabled()) {
    return listDocumentsV2(filters)
  }

  const [sets, templatesRes, metaMap] = await Promise.all([
    listAllDocumentSets(),
    supabaseAdmin.from('document_templates').select('*').order('usage_count', { ascending: false }),
    getMetaMap(),
  ])

  const results: UnifiedDocumentRecord[] = []
  const seenSlugs = new Set<string>()

  // 1. Document Sets + Spokes
  for (const set of sets) {
    const full = await getDocumentSet(set.slug)
    const setMeta = metaMap[set.slug] || {}
    seenSlugs.add(set.slug)
    results.push({
      id: set.id,
      slug: set.slug,
      title: setMeta.title || set.title,
      doc_type: 'set',
      status: (setMeta.status as UnifiedDocStatus) || set.status,
      category: 'document_sets',
      set_slug: set.slug,
      step_number: null,
      quick_answer: setMeta.quick_answer ?? set.quick_answer,
      description: setMeta.description ?? set.description,
      body: setMeta.body ?? setMeta.description ?? set.description,
      details_markdown: setMeta.details_markdown || '',
      faqs: Array.isArray(setMeta.faqs) ? setMeta.faqs : (set.faqs || []),
      seo_title: setMeta.seo_title ?? set.seo_title,
      seo_description: setMeta.seo_description ?? set.seo_description,
      tags: Array.isArray(setMeta.tags) ? setMeta.tags : (set.variant_tags || []),
      governing_section: setMeta.governing_section || 'Companies Act, 2013',
      regulation_reference: setMeta.regulation_reference || null,
      source: setMeta.source || 'Ministry of Corporate Affairs',
      version: setMeta.version || set.version,
      law_as_at: setMeta.law_as_at || set.law_as_at,
      last_verified: setMeta.last_verified || set.last_verified,
      changelog: Array.isArray(setMeta.changelog) ? setMeta.changelog : (full?.changelog || []),
      reviewer_name: setMeta.reviewer_name ?? set.reviewer_name,
      reviewer_status: setMeta.reviewer_status || set.reviewer_status,
      reviewer_date: setMeta.reviewer_date ?? set.reviewer_date,
      who_signs: setMeta.who_signs || null,
      when_filed: setMeta.when_filed || null,
      common_mistakes: Array.isArray(setMeta.common_mistakes) ? setMeta.common_mistakes : (set.common_mistakes || []),
      needs_reverification: Boolean(set.needs_reverification || setMeta.needs_reverification),
      reverification_notes: setMeta.reverification_notes || set.reverification_notes,
      docx_url: `/api/documents/sets/${set.slug}/pack`,
      pdf_url: null,
      superseded_files: [],
      usage_count: Number(setMeta.usage_count || 0),
      downloads_word: Number(setMeta.downloads_word || 0),
      downloads_pdf: Number(setMeta.downloads_pdf || 0),
      fields: Array.isArray(setMeta.fields) ? setMeta.fields : [],
      is_active: (setMeta.status || set.status) !== 'archived',
      is_free: true,
      created_at: set.created_at,
      updated_at: set.updated_at,
    })

    for (const spoke of full?.documents || []) {
      const spMeta = metaMap[spoke.spoke_slug] || {}
      seenSlugs.add(spoke.spoke_slug)
      results.push({
        id: spoke.id,
        slug: spoke.spoke_slug,
        title: spMeta.title || spoke.title,
        doc_type: 'spoke',
        status: (spMeta.status as UnifiedDocStatus) || (spoke.status === 'active' ? 'published' : spoke.status),
        category: 'document_sets',
        set_slug: set.slug,
        step_number: spoke.step_number,
        quick_answer: spMeta.quick_answer || '',
        description: spMeta.description || `${spoke.title} (${spoke.governing_section})`,
        body: spMeta.body || spoke.template_text,
        details_markdown: spMeta.details_markdown || '',
        faqs: spMeta.faqs || spoke.faqs || [],
        seo_title: spMeta.seo_title || spoke.seo_title,
        seo_description: spMeta.seo_description || spoke.seo_description,
        tags: spMeta.tags || [],
        governing_section: spMeta.governing_section || spoke.governing_section,
        regulation_reference: spMeta.regulation_reference || spoke.governing_section,
        source: spMeta.source || 'Ministry of Corporate Affairs',
        version: spMeta.version || spoke.version,
        law_as_at: spMeta.law_as_at || set.law_as_at,
        last_verified: spMeta.last_verified || set.last_verified,
        changelog: spMeta.changelog || [],
        reviewer_name: spMeta.reviewer_name ?? set.reviewer_name,
        reviewer_status: spMeta.reviewer_status || set.reviewer_status,
        reviewer_date: spMeta.reviewer_date ?? set.reviewer_date,
        who_signs: spMeta.who_signs ?? spoke.who_signs,
        when_filed: spMeta.when_filed ?? spoke.when_filed,
        common_mistakes: spMeta.common_mistakes || [],
        needs_reverification: Boolean(spMeta.needs_reverification || set.needs_reverification),
        reverification_notes: spMeta.reverification_notes || set.reverification_notes,
        docx_url: spMeta.docx_url || spoke.docx_url,
        pdf_url: spMeta.pdf_url || spoke.pdf_url,
        superseded_files: spMeta.superseded_files || spoke.superseded_files || [],
        usage_count: Number(spMeta.usage_count || 0),
        downloads_word: Number(spMeta.downloads_word || 0),
        downloads_pdf: Number(spMeta.downloads_pdf || 0),
        fields: [],
        is_active: spoke.status === 'active',
        is_free: true,
        created_at: spoke.created_at,
        updated_at: spMeta.updated_at || spoke.updated_at,
      })
    }
  }

  // 2. DB Templates (including any newly created documents)
  for (const row of templatesRes.data || []) {
    if (seenSlugs.has(row.slug)) continue
    seenSlugs.add(row.slug)
    results.push(mapTemplateRowToUnified(row, metaMap[row.slug] || {}))
  }

  // 3. Dedicated Standalone / Generator App Router pages not yet in document_templates
  for (const item of STANDALONE_DOCUMENT_CATALOG) {
    if (seenSlugs.has(item.slug)) continue
    seenSlugs.add(item.slug)
    const meta = metaMap[item.slug] || {}
    results.push({
      id: `standalone-${item.slug}`,
      slug: item.slug,
      title: meta.title || item.title,
      doc_type: (meta.doc_type as UnifiedDocType) || item.doc_type,
      status: (meta.status as UnifiedDocStatus) || 'published',
      category: meta.category || item.category,
      set_slug: meta.set_slug || null,
      step_number: meta.step_number ?? null,
      quick_answer: meta.quick_answer || '',
      description: meta.description || item.description,
      body: meta.body || '',
      faqs: Array.isArray(meta.faqs) ? meta.faqs : [],
      seo_title: meta.seo_title || null,
      seo_description: meta.seo_description || null,
      tags: Array.isArray(meta.tags) ? meta.tags : [],
      governing_section: meta.governing_section || item.governing_section,
      regulation_reference: meta.regulation_reference || item.governing_section,
      source: meta.source || null,
      version: meta.version || 'v1.0',
      law_as_at: meta.law_as_at || '2026-12-04',
      last_verified: meta.last_verified || '2026-12-04',
      changelog: Array.isArray(meta.changelog) ? meta.changelog : [],
      reviewer_name: meta.reviewer_name || null,
      reviewer_status: meta.reviewer_status === 'signed_off' ? 'signed_off' : 'under_review',
      reviewer_date: meta.reviewer_date || null,
      who_signs: meta.who_signs || null,
      when_filed: meta.when_filed || null,
      common_mistakes: Array.isArray(meta.common_mistakes) ? meta.common_mistakes : [],
      needs_reverification: Boolean(meta.needs_reverification),
      reverification_notes: meta.reverification_notes || null,
      docx_url: meta.docx_url || null,
      pdf_url: meta.pdf_url || null,
      superseded_files: Array.isArray(meta.superseded_files) ? meta.superseded_files : [],
      usage_count: Number(meta.usage_count || 0),
      downloads_word: Number(meta.downloads_word || 0),
      downloads_pdf: Number(meta.downloads_pdf || 0),
      fields: Array.isArray(meta.fields) ? meta.fields : [],
      is_active: meta.status !== 'archived',
      is_free: true,
      created_at: meta.created_at || '2026-06-01T00:00:00.000Z',
      updated_at: meta.updated_at || '2026-12-04T00:00:00.000Z',
    })
  }

  return results.filter((doc) => {
    if (filters?.type && doc.doc_type !== filters.type) return false
    if (filters?.status && doc.status !== filters.status) return false
    if (filters?.category && doc.category !== filters.category) return false
    if (
      filters?.needs_reverification !== undefined &&
      filters?.needs_reverification !== null &&
      doc.needs_reverification !== filters.needs_reverification
    ) {
      return false
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase()
      const hit =
        doc.title.toLowerCase().includes(q) ||
        doc.slug.toLowerCase().includes(q) ||
        doc.description.toLowerCase().includes(q) ||
        doc.governing_section.toLowerCase().includes(q)
      if (!hit) return false
    }
    return true
  })
}

export async function getUnifiedDocument(idOrSlug: string): Promise<UnifiedDocumentRecord | null> {
  if (isDocumentsV2Enabled()) {
    return getDocumentV2(idOrSlug)
  }

  const all = await listUnifiedDocuments()
  return all.find((d) => d.id === idOrSlug || d.slug === idOrSlug) || null
}

export async function createUnifiedDocument(input: Record<string, any>): Promise<UnifiedDocumentRecord> {
  if (isDocumentsV2Enabled()) {
    return createDocumentV2(input)
  }

  const docType: UnifiedDocType = input.doc_type || 'template'
  const slug = String(input.slug || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/(^-|-$)+/g, '')

  if (!slug || !input.title) {
    throw new Error('Missing mandatory fields: title and slug')
  }

  const existing = await getUnifiedDocument(slug)
  if (existing) {
    throw new Error(`Document with slug '${slug}' already exists`)
  }

  const status: UnifiedDocStatus = input.status || 'draft'
  const nowIso = new Date().toISOString()
  const today = nowIso.split('T')[0]

  const metaPatch = {
    title: String(input.title).trim(),
    doc_type: docType,
    status,
    quick_answer: input.quick_answer || '',
    faqs: Array.isArray(input.faqs) ? input.faqs : [],
    seo_title: input.seo_title || null,
    seo_description: input.seo_description || null,
    governing_section: input.governing_section || '',
    version: input.version || 'v1.0',
    law_as_at: input.law_as_at || today,
    last_verified: input.last_verified || today,
    changelog: Array.isArray(input.changelog) ? input.changelog : [],
    reviewer_name: input.reviewer_name || null,
    reviewer_status: input.reviewer_status === 'signed_off' ? 'signed_off' : 'under_review',
    reviewer_date: input.reviewer_date || null,
    who_signs: input.who_signs || null,
    when_filed: input.when_filed || null,
    common_mistakes: Array.isArray(input.common_mistakes) ? input.common_mistakes : [],
    needs_reverification: Boolean(input.needs_reverification),
    reverification_notes: input.reverification_notes || null,
    docx_url: input.docx_url || null,
    pdf_url: input.pdf_url || null,
    superseded_files: [],
    set_slug: input.set_slug || null,
    step_number: input.step_number ?? null,
    updated_at: nowIso,
  }

  const { data: inserted, error } = await supabaseAdmin
    .from('document_templates')
    .insert({
      name: String(input.title).trim(),
      slug,
      description: String(input.description || input.quick_answer || input.title).trim(),
      category: input.category || 'company_drafts',
      template_content: String(input.body || input.template_content || ''),
      fields: Array.isArray(input.fields) ? input.fields : [],
      regulation_reference: input.governing_section || input.regulation_reference || null,
      source: input.source || null,
      last_verified: input.last_verified || today,
      is_active: status === 'published',
      is_free: input.is_free !== false,
      display_order: Number(input.display_order || 0),
      tags: Array.isArray(input.tags) ? input.tags : [],
      ai_system_prompt: input.ai_system_prompt || null,
      usage_count: 0,
    })
    .select('*')
    .single()

  if (error || !inserted) {
    throw new Error(error?.message || 'Failed to insert document')
  }

  await saveDocMeta(slug, metaPatch)
  const created = await getUnifiedDocument(slug)
  if (!created) {
    return mapTemplateRowToUnified(inserted, metaPatch)
  }
  return created
}

export const UPDATABLE_DOCUMENT_FIELDS = new Set<string>([
  'title',
  'name',
  'slug',
  'doc_type',
  'status',
  'category',
  'set_slug',
  'step_number',
  'quick_answer',
  'description',
  'body',
  'template_content',
  'faqs',
  'seo_title',
  'seo_description',
  'tags',
  'governing_section',
  'regulation_reference',
  'source',
  'version',
  'law_as_at',
  'last_verified',
  'changelog',
  'reviewer_name',
  'reviewer_status',
  'reviewer_date',
  'who_signs',
  'when_filed',
  'common_mistakes',
  'needs_reverification',
  'reverification_notes',
  'docx_url',
  'pdf_url',
  'superseded_files',
  'fields',
  'is_active',
  'is_free',
  'display_order',
  'ai_system_prompt',
  'details_markdown',
])

export function validateUpdatableDocumentPatch(patch: Record<string, any>): string[] {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return []
  return Object.keys(patch).filter((k) => !UPDATABLE_DOCUMENT_FIELDS.has(k))
}

export async function updateUnifiedDocument(
  idOrSlug: string,
  patch: Record<string, any>
): Promise<{ document: UnifiedDocumentRecord; oldSlug: string; slugChanged: boolean }> {
  if (isDocumentsV2Enabled()) {
    return updateDocumentV2(idOrSlug, patch)
  }

  const existing = await getUnifiedDocument(idOrSlug)
  if (!existing) {
    throw new Error(`Document '${idOrSlug}' not found`)
  }

  const oldSlug = existing.slug
  let targetSlug = oldSlug
  let slugChanged = false

  if (patch.slug && patch.slug !== oldSlug) {
    const cleanNew = String(patch.slug)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/(^-|-$)+/g, '')
    if (!cleanNew) {
      throw new Error('Invalid slug format')
    }
    const collision = await getUnifiedDocument(cleanNew)
    if (collision && collision.id !== existing.id) {
      throw new Error(`Slug '${cleanNew}' is already in use`)
    }
    targetSlug = cleanNew
    slugChanged = true
    await recordDocumentSlugRedirect(oldSlug, targetSlug)
  }

  const bodyText = patch.body ?? patch.template_content

  if (existing.doc_type === 'set') {
    const setPatch: Record<string, any> = {}
    for (const k of [
      'title',
      'quick_answer',
      'description',
      'reviewer_name',
      'reviewer_status',
      'reviewer_date',
      'law_as_at',
      'last_verified',
      'version',
      'common_mistakes',
      'faqs',
      'seo_title',
      'seo_description',
      'needs_reverification',
      'reverification_notes',
      'status',
    ]) {
      if (patch[k] !== undefined) setPatch[k] = patch[k]
    }
    if (patch.tags !== undefined) setPatch.variant_tags = patch.tags
    if (Object.keys(setPatch).length > 0) {
      await updateDocumentSetInDb(existing.slug, setPatch)
    }
  } else if (existing.doc_type === 'spoke') {
    const spokePatch: Record<string, any> = {}
    for (const k of [
      'title',
      'governing_section',
      'version',
      'who_signs',
      'when_filed',
      'faqs',
      'seo_title',
      'seo_description',
      'docx_url',
      'pdf_url',
      'superseded_files',
    ]) {
      if (patch[k] !== undefined) spokePatch[k] = patch[k]
    }
    if (bodyText !== undefined) {
      spokePatch.template_text = bodyText
      // Edited Markdown becomes the authoritative source; old uploaded binaries may be stale.
      spokePatch.docx_url = null
      spokePatch.pdf_url = null
    }
    if (Object.keys(spokePatch).length > 0) {
      await supabaseAdmin
        .from('document_set_documents')
        .update({ ...spokePatch, updated_at: new Date().toISOString() })
        .eq('spoke_slug', existing.slug)
    }
    if (bodyText !== undefined) {
      await supabaseAdmin
        .from('document_templates')
        .update({ template_content: bodyText, updated_at: new Date().toISOString() })
        .eq('slug', existing.slug)
    }
  } else if (!existing.id.startsWith('standalone-')) {
    const dbPatch: Record<string, any> = { updated_at: new Date().toISOString() }
    if (patch.title !== undefined) dbPatch.name = patch.title
    if (slugChanged) dbPatch.slug = targetSlug
    if (patch.description !== undefined) dbPatch.description = patch.description
    if (patch.category !== undefined) dbPatch.category = patch.category
    if (bodyText !== undefined) dbPatch.template_content = bodyText
    if (patch.fields !== undefined) dbPatch.fields = patch.fields
    if (patch.governing_section !== undefined || patch.regulation_reference !== undefined) {
      dbPatch.regulation_reference = patch.governing_section ?? patch.regulation_reference
    }
    if (patch.source !== undefined) dbPatch.source = patch.source
    if (patch.last_verified !== undefined) dbPatch.last_verified = patch.last_verified
    if (patch.tags !== undefined) dbPatch.tags = patch.tags
    if (patch.status !== undefined) dbPatch.is_active = patch.status === 'published'
    if (bodyText !== undefined) {
      // Public downloads are compiled from this body after an editorial change.
      dbPatch.docx_url = null
      dbPatch.pdf_url = null
    }

    await supabaseAdmin.from('document_templates').update(dbPatch).eq('id', existing.id)
  }

  const metaPatch: Record<string, any> = {}
  const metaKeys = [
    'title',
    'doc_type',
    'status',
    'category',
    'set_slug',
    'step_number',
    'quick_answer',
    'description',
    'details_markdown',
    'faqs',
    'seo_title',
    'seo_description',
    'tags',
    'governing_section',
    'regulation_reference',
    'source',
    'version',
    'law_as_at',
    'last_verified',
    'changelog',
    'reviewer_name',
    'reviewer_status',
    'reviewer_date',
    'who_signs',
    'when_filed',
    'common_mistakes',
    'fields',
    'needs_reverification',
    'reverification_notes',
    'docx_url',
    'pdf_url',
    'superseded_files',
  ]
  for (const k of metaKeys) {
    if (patch[k] !== undefined) metaPatch[k] = patch[k]
  }
  if (bodyText !== undefined) {
    metaPatch.body = bodyText
    metaPatch.docx_url = null
    metaPatch.pdf_url = null
  }
  if (slugChanged) metaPatch.slug_redirect_from = oldSlug

  if (Object.keys(metaPatch).length > 0) {
    await saveDocMeta(targetSlug, metaPatch)
  }

  const refreshed = await getUnifiedDocument(targetSlug)
  if (!refreshed) {
    throw new Error('Failed to read back updated document')
  }
  return { document: refreshed, oldSlug, slugChanged }
}

export async function flagAllAffectedDocumentsNeedsReverification(noteText: string): Promise<number> {
  let flaggedCount = 0
  try {
    await supabaseAdmin
      .from('document_sets')
      .update({
        needs_reverification: true,
        reverification_notes: noteText,
        updated_at: new Date().toISOString(),
      })
      .neq('status', 'archived')
    flaggedCount += 1
  } catch {
    // Best-effort
  }

  try {
    const docs = await listUnifiedDocuments()
    const targets = docs.filter((d) => d.status !== 'archived' && (d.doc_type === 'spoke' || d.doc_type === 'set' || d.doc_type === 'standalone' || d.doc_type === 'generator' || d.doc_type === 'template'))
    for (const d of targets) {
      await saveDocMeta(d.slug, {
        needs_reverification: true,
        reverification_notes: noteText,
      })
      flaggedCount += 1
    }
  } catch {
    // Best-effort
  }

  return flaggedCount
}

export const PILOT_SLUGS_INFO = {
  setSlug: DIRECTOR_APPOINTMENT_SET_SEED.slug,
  spokeSlugs: DOCUMENT_SET_DOCUMENTS_SEED.map((d) => d.spoke_slug),
}
