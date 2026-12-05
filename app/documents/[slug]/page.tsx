import { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { supabaseDocuments } from '@/lib/supabase-documents'
import { supabaseAdmin } from '@/lib/supabase-server'
import { getCachedDocumentTemplate } from '@/lib/document-template-cache'
import { getDocumentSlugRedirect, getUnifiedDocument, listUnifiedDocuments, type UnifiedDocumentRecord } from '@/lib/unified-documents'
import { getDocumentSetV2, isDocumentsV2Enabled } from '@/lib/documents/v2-repository'
import { getDocumentSeoGuide } from '@/lib/documents-seo-guides'
import DocumentSeoGuideSection from '@/components/DocumentSeoGuideSection'
import UnifiedDocumentShell from '@/components/documents/UnifiedDocumentShell'
import DocumentGeneratorClient from './DocumentGeneratorClient'

export const revalidate = false // Fully static; instant on-demand via revalidateDocumentMutation
export const dynamicParams = true

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateStaticParams() {
  try {
    const client = supabaseDocuments || supabaseAdmin
    if (!client) return []
    const { data } = await client
      .from('document_templates')
      .select('slug')
      .eq('is_active', true)

    if (!data) return []
    return data.map((t: { slug: string }) => ({ slug: t.slug }))
  } catch {
    return []
  }
}

export default async function DocumentSlugPage({ params }: PageProps) {
  const resolvedParams = await params
  const slug = resolvedParams?.slug

  if (!slug) {
    notFound()
  }

  const [template, unifiedDoc] = await Promise.all([
    getCachedDocumentTemplate(slug),
    getUnifiedDocument(slug),
  ])

  if (!template && !unifiedDoc) {
    const redirectedSlug = await getDocumentSlugRedirect(slug)
    if (redirectedSlug && redirectedSlug !== slug) {
      permanentRedirect(`/documents/${redirectedSlug}`)
    }
    notFound()
  }

  if (
    unifiedDoc &&
    (unifiedDoc.status === 'archived' ||
      unifiedDoc.status === 'draft' ||
      unifiedDoc.status === 'superseded')
  ) {
    notFound()
  }

  const guide = getDocumentSeoGuide(slug)

  const docRecord = unifiedDoc || {
    id: template.id,
    slug,
    title: template.name,
    doc_type: 'template' as const,
    status: 'published' as const,
    category: template.category || 'company_drafts',
    set_slug: null,
    step_number: null,
    quick_answer: guide?.introSummary || template.description || '',
    description: template.description || '',
    body: template.template_content || '',
    faqs: guide?.faqs?.map((f) => ({ question: f.question, answer: f.answer })) || [],
    seo_title: guide?.seoTitle || null,
    seo_description: guide?.metaDescription || null,
    tags: template.tags || [],
    governing_section: template.regulation_reference || 'Companies Act, 2013',
    regulation_reference: template.regulation_reference || null,
    source: template.source || null,
    version: 'v1.0',
    law_as_at: template.last_verified || '2026-12-04',
    last_verified: template.last_verified || '2026-12-04',
    changelog: [],
    reviewer_name: null,
    reviewer_status: 'under_review' as const,
    reviewer_date: null,
    who_signs: null,
    when_filed: null,
    common_mistakes: [],
    needs_reverification: false,
    reverification_notes: null,
    docx_url: null,
    pdf_url: null,
    superseded_files: [],
    usage_count: template.usage_count || 0,
    downloads_word: 0,
    downloads_pdf: 0,
    fields: template.fields || [],
    is_active: template.is_active !== false,
    is_free: template.is_free !== false,
    created_at: template.created_at || new Date().toISOString(),
    updated_at: template.updated_at || new Date().toISOString(),
  }

  let setSteps: UnifiedDocumentRecord[] = []
  if (docRecord.doc_type === 'set') {
    if (isDocumentsV2Enabled()) {
      const setV2 = await getDocumentSetV2(docRecord.slug)
      setSteps = (setV2?.items || []).map((item) => item.document)
    } else {
      const allPublished = await listUnifiedDocuments({ status: 'published' })
      setSteps = allPublished
        .filter((d) => d.set_slug === docRecord.slug && d.slug !== docRecord.slug)
        .sort((a, b) => (a.step_number ?? 999) - (b.step_number ?? 999))
    }
  }

  return (
    <main>
      <UnifiedDocumentShell
        doc={docRecord}
        h1Override={guide?.h1}
        heroBadge={guide?.heroBadge}
        quickAnswerOverride={docRecord.quick_answer || guide?.introSummary}
        setSteps={setSteps}
      >
        {template && Array.isArray(template.fields) && template.fields.length > 0 && (
          <DocumentGeneratorClient
            slugOverride={slug}
            initialTemplate={template}
            hasSeoGuide={Boolean(guide)}
            heroTitle={guide?.h1}
            heroBadge={guide?.heroBadge}
            heroIntro={guide?.introSummary}
            embeddedInShell={true}
          />
        )}
      </UnifiedDocumentShell>
      {guide && (
        <DocumentSeoGuideSection
          guide={guide}
          templateName={docRecord.title}
        />
      )}
    </main>
  )
}
