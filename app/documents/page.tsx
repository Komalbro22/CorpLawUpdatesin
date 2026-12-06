import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, FileCheck2, FolderArchive, Sparkles } from 'lucide-react'
import { supabaseDocuments } from '@/lib/supabase-documents'
import { listUnifiedDocuments } from '@/lib/unified-documents'
import { isDocumentsV2Enabled } from '@/lib/documents/v2-repository'
import { MVP_DOCUMENTS_META } from '@/lib/doc-generator/ai-engine'
import DocumentIntentSearch from '@/components/documents/DocumentIntentSearch'
import DocumentTemplateDirectory from '@/components/documents/DocumentTemplateDirectory'
import HubExploreLinks from '@/components/HubExploreLinks'

export const metadata: Metadata = {
  title: 'Legal Document Generator India',
  description: 'Find and draft statutory corporate documents, board resolutions, and commercial agreements for Indian companies.',
  keywords: ['legal document generator', 'free board resolution generator', 'draft lease agreement india', 'online rent agreement format', 'mca compliance documents'],
  alternates: { canonical: 'https://www.corplawupdates.in/documents' },
}

export const revalidate = false

export default async function DocumentsPage() {
  let templates: any[] = []

  if (isDocumentsV2Enabled()) {
    const v2Docs = await listUnifiedDocuments({ status: 'published' }).catch(() => [])
    templates = v2Docs
      .filter((document) => document.doc_type !== 'set')
      .map((document) => ({
        id: document.id,
        name: document.title,
        slug: document.slug,
        description: document.description,
        category: document.category,
        source: document.source,
        is_free: document.is_free,
        usage_count: document.usage_count,
        tags: document.tags,
      }))
  } else if (supabaseDocuments) {
    const { data } = await supabaseDocuments
      .from('document_templates')
      .select('id, name, slug, description, category, source, is_free, usage_count, tags')
      .eq('is_active', true)
      .order('display_order')
    templates = data || []
  }

  const allUnifiedDocs = await listUnifiedDocuments({ status: 'published' }).catch(() => [])
  const dynamicSets = allUnifiedDocs
    .filter((document) => document.doc_type === 'set' && document.slug !== 'director-appointment-set')
    .map((set) => ({
      ...set,
      stepCount: allUnifiedDocs.filter((document) => document.set_slug === set.slug && document.slug !== set.slug).length,
    }))

  return (
    <div className="document-hub-page min-h-dvh bg-slate-50 dark:bg-slate-950">
      <section className="document-hub-hero bg-navy px-4 py-12 md:py-16">
        <div className="mx-auto max-w-6xl">
          <div className="document-hub-hero-copy">
            <span className="document-hub-eyebrow"><Sparkles size={14} /> AI POWERED · FREE · MCA &amp; ICSI SS-1 COMPLIANT</span>
            <h1>Legal Document Generator</h1>
            <p>Generate structured corporate resolutions, statutory forms, and commercial deeds aligned with the Companies Act, 2013 and Secretarial Standards.</p>
            <div className="document-hub-stats" aria-label="Document studio facts">
              <div><strong>{templates.length + 3}+</strong><span>Document types</span></div>
              <div><strong>ICSI SS-1</strong><span>Standard format</span></div>
              <div><strong>Free</strong><span>Always</span></div>
              <div><strong>AI Studio</strong><span>Multi-turn DOCX</span></div>
            </div>
          </div>
          <div className="document-hub-finder">
            <DocumentIntentSearch />
            <div className="document-hub-examples" aria-label="Example searches">
              <span>Try:</span>
              {['Open a company bank account', 'Director resigned, inform ROC', 'Taking a loan from HDFC Bank', 'Change registered office'].map((example) => (
                <span key={example} className="document-hub-example-chip">{example}</span>
              ))}
            </div>
            <Link href="/documents/saved" className="document-hub-saved-link">View saved drafts <ArrowRight size={14} /></Link>
          </div>
        </div>
      </section>

      <div className="document-hub-notice">
        Drafts are for reference only. Always verify with a qualified legal professional before filing with MCA or statutory authorities.
      </div>

      <main className="document-hub-content mx-auto max-w-6xl space-y-12 px-4 py-10 md:py-12">
        <section className="document-set-section" aria-labelledby="document-sets-heading">
          <div className="document-section-heading">
            <div>
              <p className="document-kicker">EVENT-BASED DOCUMENT SETS</p>
              <h2 id="document-sets-heading">Everything for a filing, in order</h2>
              <p>Complete multi-step secretarial packs arranged in statutory filing order.</p>
            </div>
            <span className="document-section-count">{1 + dynamicSets.length} complete packs</span>
          </div>
          <div className="document-set-grid">
            <article className="document-set-card">
              <div className="document-set-card-top"><span><FolderArchive size={15} /> 11-STEP PACK</span><span className="document-set-free">FREE</span></div>
              <h3>Director Appointment Set</h3>
              <p>Board notices, DIR-2, DIR-8, board resolution, MBP-1, AGM regularisation, appointment letter, and an interactive checklist.</p>
              <div className="document-set-card-bottom"><span>Companies Act, 2013 · Sec 161(1) &amp; 152</span><Link href="/documents/director-appointment-set">Open 11-step set <ArrowRight size={15} /></Link></div>
            </article>
            {dynamicSets.slice(0, 3).map((set) => (
              <article className="document-set-card" key={set.slug}>
                <div className="document-set-card-top"><span><FolderArchive size={15} /> {set.stepCount > 0 ? `${set.stepCount}-STEP PACK` : 'DOCUMENT SET'}</span><span className="document-set-free">{set.is_free ? 'FREE' : 'REVIEWED'}</span></div>
                <h3>{set.title}</h3>
                <p>{set.description}</p>
                <div className="document-set-card-bottom"><span>{set.governing_section || 'Companies Act, 2013'}</span><Link href={`/documents/${set.slug}`}>Open set <ArrowRight size={15} /></Link></div>
              </article>
            ))}
          </div>
        </section>

        <section id="ai-studio" className="document-ai-feature" aria-labelledby="ai-studio-heading">
          <div className="document-ai-feature-heading">
            <div>
              <p className="document-kicker">GUIDED DRAFTING</p>
              <h2 id="ai-studio-heading">AI Document Studio</h2>
              <p>Multi-turn drafting with dynamic details, statutory references, a live document preview, and Word export.</p>
            </div>
            <span className="document-ai-ready"><FileCheck2 size={15} /> DOCX export ready</span>
          </div>
          <div className="document-ai-grid">
            {MVP_DOCUMENTS_META.map((document) => (
              <article className="document-ai-card" key={document.id}>
                <div className="document-ai-card-meta"><span>{document.category}</span><span>~{document.estimatedMinutes} min</span></div>
                <h3>{document.title}</h3>
                <p>{document.shortDescription}</p>
                <div className="document-ai-card-bottom"><span>{document.actReference}</span><Link href={`/documents/generator/${document.id}`}>Launch AI <ArrowRight size={15} /></Link></div>
              </article>
            ))}
          </div>
        </section>

        <DocumentTemplateDirectory templates={templates} />

        <HubExploreLinks
          title="Related Compliance Tools"
          links={[
            { href: '/tools/fee-calculator', label: 'ROC Fee Calculator', desc: 'Late fees & penalties' },
            { href: '/tools/cin-decoder', label: 'CIN Decoder', desc: 'Decode company CINs' },
            { href: '/calendar', label: 'Compliance Calendar', desc: '90+ deadlines' },
            { href: '/updates', label: 'Latest Updates', desc: 'MCA, SEBI, RBI briefs' },
          ]}
          className="mt-12"
        />
      </main>
    </div>
  )
}
