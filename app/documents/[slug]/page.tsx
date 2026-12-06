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
import DocumentFillWorkspace from '@/components/documents/DocumentFillWorkspace'
import { renderDocumentMarkdownToHtml } from '@/lib/documents/placeholder-renderer'
import { getFillableTemplateFields, prepareSignerRoleTemplate } from '@/lib/documents/fillable-template'

export const revalidate = 60 // ISR 60s + on-demand revalidation so API edits go live automatically
export const dynamicParams = true

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const doc = await getUnifiedDocument(slug).catch(() => null)
  const guide = getDocumentSeoGuide(slug)
  const title = doc?.seo_title || doc?.title || guide?.seoTitle || 'Legal Document Format | CorpLawUpdates.in'
  const description =
    doc?.seo_description || doc?.description || guide?.metaDescription || ''

  return {
    title,
    description,
    alternates: {
      canonical: `https://www.corplawupdates.in/documents/${slug}`,
    },
    openGraph: {
      title,
      description,
      type: 'article',
      url: `https://www.corplawupdates.in/documents/${slug}`,
    },
  }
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
  const fillableTemplate = template || (slug === 'board-resolution-for-dividend-declaration'
    ? await getCachedDocumentTemplate('board-resolution-dividend')
    : null)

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

  const docRecord: UnifiedDocumentRecord = unifiedDoc || {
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
    details_markdown: '',
    faqs: guide?.faqs?.map((f) => ({ question: f.question, answer: f.answer })) || [],
    seo_title: guide?.seoTitle || null,
    seo_description: guide?.metaDescription || null,
    tags: template.tags || [],
    governing_section: template.regulation_reference || 'Companies Act, 2013',
    regulation_reference: template.regulation_reference || null,
    source: template.source || null,
    version: 'v1.0',
    law_as_at: template.last_verified || '',
    last_verified: template.last_verified || '',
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

  const detectedFieldIds = Array.from(new Set(
    [...(docRecord.body || '').matchAll(/{{\s*([A-Za-z0-9_* -]+)\s*}}/g)]
      .map(match => match[1].trim().replace(/\*/g, '_').replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').toUpperCase())
      .filter(Boolean)
  ))
  const generatorTemplate = fillableTemplate && docRecord.doc_type !== 'set'
    ? {
        id: fillableTemplate.id,
        name: docRecord.title,
        slug: docRecord.slug,
        description: docRecord.description || fillableTemplate.description,
        category: docRecord.category || fillableTemplate.category,
        template_content: prepareSignerRoleTemplate(docRecord.body || fillableTemplate.template_content),
        fields: getFillableTemplateFields(
          docRecord.body || fillableTemplate.template_content,
          docRecord.fields?.length
          ? docRecord.fields
          : fillableTemplate.fields?.length ? fillableTemplate.fields : detectedFieldIds.map(id => ({
              id,
              label: id.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase()),
              type: 'text' as const,
              required: false,
              help_text: 'Optional — enter a value to replace this highlighted field in the draft.',
            }))
        ),
        regulation_reference: docRecord.governing_section || fillableTemplate.regulation_reference,
        source: fillableTemplate.source,
        last_verified: docRecord.last_verified || fillableTemplate.last_verified,
      }
    : null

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
        h1Override={docRecord.title || guide?.h1}
        heroBadge={docRecord.governing_section || guide?.heroBadge}
        quickAnswerOverride={docRecord.quick_answer || guide?.introSummary}
        setSteps={setSteps}
        customizer={generatorTemplate ? (
          <DocumentFillWorkspace
            slug={generatorTemplate.slug}
            title={generatorTemplate.name}
            bodyHtml={renderDocumentMarkdownToHtml(generatorTemplate.template_content, { highlightPlaceholders: true })}
            fields={generatorTemplate.fields}
          />
        ) : undefined}
      />
      {!docRecord.details_markdown && guide && (
        <DocumentSeoGuideSection
          guide={guide}
          templateName={docRecord.title}
        />
      )}
    </main>
  )
}
