import { Metadata } from 'next'
import Link from 'next/link'
import { supabaseDocuments } from '@/lib/supabase-documents'
import { listUnifiedDocuments } from '@/lib/unified-documents'
import { isDocumentsV2Enabled } from '@/lib/documents/v2-repository'
import DocumentIntentSearch from '@/components/documents/DocumentIntentSearch'
import HubExploreLinks from '@/components/HubExploreLinks'
import { formatTemplateSource } from '@/lib/document-clause-checker'
import { MVP_DOCUMENTS_META } from '@/lib/doc-generator/ai-engine'

export const metadata: Metadata = {
  title: 'Legal Document Generator India',
  description: 'Generate statutory corporate documents, board resolutions, MOA drafts, and commercial agreements tailored to Indian corporate law and secretarial standards.',
  keywords: ['legal document generator', 'free board resolution generator', 'draft lease agreement india', 'online rent agreement format', 'mca compliance documents'],
  alternates: {
    canonical: 'https://www.corplawupdates.in/documents',
  },
}

export const revalidate = false // Fully static; instant on-demand via revalidateDocumentMutation

const categoryConfig = {
  board_resolution: {
    label: 'Board Resolutions',
    icon: '🏛️',
    color: 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/30 dark:border-blue-900/50 dark:text-blue-300',
    description: 'Draft format for preparing a certified true copy where applicable.'
  },
  commercial_contracts: {
    label: 'Commercial Contracts & Deeds',
    icon: '📑',
    color: 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/30 dark:border-indigo-900/50 dark:text-indigo-300',
    description: 'Partnership deeds, power of attorney, SLAs, joint venture agreements'
  },
  appointments: {
    label: 'Appointment Letters',
    icon: '📄',
    color: 'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-950/30 dark:border-amber-900/50 dark:text-amber-300',
    description: 'Director, KMP, CS appointment letters'
  },
  company_drafts: {
    label: 'Company Drafts',
    icon: '🏢',
    color: 'bg-cyan-50 border-cyan-200 text-cyan-700 dark:bg-cyan-950/30 dark:border-cyan-900/50 dark:text-cyan-300',
    description: 'Share transfers, MOA amendments, statutory registers'
  },
  shareholders_meeting: {
    label: 'Shareholders Meeting',
    icon: '👥',
    color: 'bg-green-50 border-green-200 text-green-700 dark:bg-green-950/30 dark:border-green-900/50 dark:text-green-300',
    description: 'AGM/EGM notices, minutes, resolutions'
  },
  agreements: {
    label: 'Agreements',
    icon: '🤝',
    color: 'bg-purple-50 border-purple-200 text-purple-700 dark:bg-purple-950/30 dark:border-purple-900/50 dark:text-purple-300',
    description: 'Employment, NDA, service agreements'
  },
  mca_forms: {
    label: 'MCA Form Guides',
    icon: '📋',
    color: 'bg-red-50 border-red-200 text-red-700 dark:bg-red-950/30 dark:border-red-900/50 dark:text-red-300',
    description: 'MGT-7, AOC-4, DIR forms'
  },
  notices: {
    label: 'Notices & Public Notices',
    icon: '📢',
    color: 'bg-teal-50 border-teal-200 text-teal-700 dark:bg-teal-950/30 dark:border-teal-900/50 dark:text-teal-300',
    description: 'Board meeting, AGM, EGM, and SEBI Public notices'
  },
  banking_finance: {
    label: 'Banking & Finance',
    icon: '🏦',
    color: 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-900/50 dark:text-emerald-300',
    description: 'Letters of Credit, Bank Guarantees, Financial Instruments'
  },
  real_estate: {
    label: 'Real Estate & Property',
    icon: '🏠',
    color: 'bg-orange-50 border-orange-200 text-orange-700 dark:bg-orange-950/30 dark:border-orange-900/50 dark:text-orange-300',
    description: 'Mortgage Deeds, Lease Agreements, and Property Transfers'
  },
  director_compliance: {
    label: 'Director Compliance',
    icon: '👤',
    color: 'bg-sky-50 border-sky-200 text-sky-700 dark:bg-sky-950/30 dark:border-sky-900/50 dark:text-sky-300',
    description: 'DIR-2, DIR-8, MBP-1 & statutory director disclosures'
  },
}

export default async function DocumentsPage() {
  let templates: any[] = []
  if (isDocumentsV2Enabled()) {
    const v2Docs = await listUnifiedDocuments({ status: 'published' }).catch(() => [])
    templates = v2Docs
      .filter((d) => d.doc_type !== 'set')
      .map((d) => ({
        id: d.id,
        name: d.title,
        slug: d.slug,
        description: d.description,
        category: d.category,
        source: d.source,
        last_verified: d.reviewer_status === 'signed_off' ? d.last_verified : null,
        is_free: d.is_free,
        usage_count: d.usage_count,
        tags: d.tags,
      }))
  } else if (supabaseDocuments) {
    const { data } = await supabaseDocuments
      .from('document_templates')
      .select('id, name, slug, description, category, source, last_verified, is_free, usage_count, tags')
      .eq('is_active', true)
      .order('display_order')
    templates = data || []
  }

  const allUnifiedDocs = await listUnifiedDocuments({ status: 'published' }).catch(() => [])
  const dynamicSets = allUnifiedDocs
    .filter((d) => d.doc_type === 'set' && d.slug !== 'director-appointment-set')
    .map((s) => ({
      ...s,
      stepCount: allUnifiedDocs.filter((d) => d.set_slug === s.slug && d.slug !== s.slug).length,
    }))

  // Group by category
  const grouped = (templates || []).reduce(
    (acc, t) => {
      if (!acc[t.category]) acc[t.category] = []
      acc[t.category].push(t)

      if (t.tags && Array.isArray(t.tags)) {
        if (t.tags.some((tag: string) => tag.toLowerCase().includes('banking') || tag.toLowerCase().includes('finance') || tag.toLowerCase().includes('credit') || tag.toLowerCase().includes('guarantee'))) {
          if (!acc['banking_finance']) acc['banking_finance'] = []
          if (t.category !== 'banking_finance') {
            acc['banking_finance'].push(t)
          }
        }
        
        if (t.tags.some((tag: string) => tag.toLowerCase().includes('real estate') || tag.toLowerCase().includes('mortgage') || tag.toLowerCase().includes('property'))) {
          if (!acc['real_estate']) acc['real_estate'] = []
          if (t.category !== 'real_estate') {
            acc['real_estate'].push(t)
          }
        }
      }

      if (t.category === 'agreements' && t.category !== 'commercial_contracts') {
        if (!acc['commercial_contracts']) acc['commercial_contracts'] = []
        acc['commercial_contracts'].push(t)
      }

      return acc
    },
    {} as Record<string, any[]>
  )

  const totalDocs = templates?.length || 0

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 transition-colors duration-200">
      
      {/* Hero */}
      <div className="bg-navy py-14 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 
                          bg-amber-400/20 text-amber-400 
                          text-xs font-bold px-3 py-1.5 
                          rounded-full mb-6 
                          uppercase tracking-wide">
            ✨ AI Powered · Free · Updated to Latest MCA Format
          </div>
          <h1 className="text-4xl md:text-5xl 
                         font-heading font-bold 
                         text-white mb-4 
                         leading-tight">
            Legal Document Generator
          </h1>
          <p className="text-slate-400 text-lg mb-8 
                        max-w-2xl mx-auto">
            Generate AI-assisted corporate document drafts based on statutory frameworks and secretarial standards. Structured for professional review and execution.
          </p>

          {/* Stats row */}
          <div className="flex justify-center gap-8 
                          mb-8 flex-wrap">
            {[
              { v: `${totalDocs + 3}+`, l: 'Document Types' },
              { v: 'ICSI SS-1', l: 'Standard Format' },
              { v: 'Free', l: 'Always' },
              { v: 'AI Studio', l: 'Multi-Turn' },
            ].map(s => (
              <div key={s.l} className="text-center">
                <div className="text-2xl font-bold 
                                text-amber-400">{s.v}</div>
                <div className="text-slate-400 text-xs">
                  {s.l}
                </div>
              </div>
            ))}
          </div>

          {/* AI Intent Search */}
          <div className="flex flex-col items-center gap-4">
            <DocumentIntentSearch />
            <div className="flex items-center gap-3 flex-wrap justify-center">
              <Link 
                href="/documents/saved" 
                className="inline-flex items-center gap-2 text-sm font-medium text-amber-400 hover:text-amber-300 transition-colors bg-white/5 px-4 py-2 rounded-full border border-white/10 hover:border-amber-400/50"
              >
                📄 View Saved Documents
              </Link>
              <Link 
                href="/documents/director-appointment-set" 
                className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-blue-100 transition-colors bg-blue-600 hover:bg-blue-500 px-4 py-2 rounded-full border border-blue-400/50 shadow-sm"
              >
                📦 Director Appointment Set (11-Step Pack) →
              </Link>
            </div>
          </div>

        </div>
      </div>

      {/* Disclaimer */}
      <div className="bg-amber-50 dark:bg-amber-950/15 border-b 
                      border-amber-200 dark:border-amber-900/35 py-3 px-4">
        <p className="text-amber-800 dark:text-amber-300 text-xs 
                      text-center max-w-3xl mx-auto">
          ⚠️ These are draft documents for reference 
          only. Always verify with a qualified legal 
          professional before filing. 
          CorpLawUpdates.in is not liable for any 
          legal consequences of use.
        </p>
      </div>

      {/* Main Content Area */}
      <div className="max-w-6xl mx-auto px-4 py-12 space-y-12">

        {/* Document Sets Hero Section */}
        <section className="rounded-2xl border-2 border-blue-500/30 bg-gradient-to-r from-blue-900/10 via-slate-900/5 to-transparent p-6 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 text-xs font-bold uppercase tracking-wider mb-2">
                📦 NEW FEATURE — EVENT-BASED DOCUMENT SETS
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground">
                Director Appointment Document Set (Private Company)
              </h2>
              <p className="mt-2 text-sm sm:text-base text-muted-foreground max-w-2xl leading-relaxed">
                Everything required to appoint an Additional Director (Sec 161(1)) and regularise at AGM (Sec 152) in exact filing order: Board notices, DIR-2, DIR-8, Board resolution, MBP-1, AGM notices, ordinary resolution, minutes extracts, and full 11-step interactive checklist.
              </p>
            </div>
            <Link
              href="/documents/director-appointment-set"
              className="inline-flex shrink-0 items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-sm transition-colors"
            >
              Explore Document Set & Downloads →
            </Link>
          </div>
        </section>

        {dynamicSets.length > 0 && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-5" aria-label="Additional Document Sets">
            {dynamicSets.map((setDoc) => (
              <div
                key={setDoc.slug}
                className="rounded-2xl border border-blue-500/25 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-4 shadow-xs"
              >
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-300 text-[11px] font-bold uppercase tracking-wider mb-2">
                    📦 DOCUMENT SET · {setDoc.stepCount > 0 ? `${setDoc.stepCount}-STEP PACK` : 'COMPLETE PACK'}
                  </div>
                  <h2 className="text-xl font-extrabold text-foreground">
                    {setDoc.title}
                  </h2>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed line-clamp-3">
                    {setDoc.description}
                  </p>
                </div>
                <Link
                  href={`/documents/${setDoc.slug}`}
                  className="inline-flex w-max items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-xs transition-colors"
                >
                  Open {setDoc.title} →
                </Link>
              </div>
            ))}
          </section>
        )}

        <section aria-labelledby="dividend-generator-heading" className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 dark:border-amber-900/50 dark:bg-amber-950/20 sm:flex sm:items-center sm:justify-between sm:p-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">Free Word & PDF generator</p>
            <h2 id="dividend-generator-heading" className="mt-2 text-xl font-bold text-slate-900 dark:text-white">Board Resolution for Dividend Declaration</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-700 dark:text-slate-300">Create a final-dividend recommendation for the AGM or an interim-dividend declaration under Section 123 of the Companies Act, 2013.</p>
          </div>
          <Link href="/documents/board-resolution-for-dividend-declaration" className="mt-4 inline-flex shrink-0 items-center gap-2 rounded-lg bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 sm:ml-6 sm:mt-0">
            Open generator <span aria-hidden="true">→</span>
          </Link>
        </section>

        <section aria-labelledby="employment-generator-heading" className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5 dark:border-indigo-900/50 dark:bg-indigo-950/20 sm:flex sm:items-center sm:justify-between sm:p-7">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-indigo-200/60 dark:bg-indigo-900/60 text-indigo-950 dark:text-indigo-200 text-[10px] font-bold uppercase tracking-wider mb-1">
              ✨ Labour Codes (2025/2026) · AI Assistant · Free Word & PDF
            </div>
            <h2 id="employment-generator-heading" className="mt-1 text-xl font-bold text-slate-900 dark:text-white">Employment Agreement & Contract Generator (India)</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-700 dark:text-slate-300">Generate an Indian employment agreement draft prepared using the statutory framework (review required before execution or filing) with AI conversational drafter, Section 2(y) 50% wage parity validation, state stamp duty calculator, and IP assignment.</p>
          </div>
          <Link href="/documents/employment-agreement" className="mt-4 inline-flex shrink-0 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 sm:ml-6 sm:mt-0 shadow-xs transition-colors">
            Open generator <span aria-hidden="true">→</span>
          </Link>
        </section>

        {/* CORE INTERACTIVE DOCUMENT GENERATORS */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 md:p-8 dark:border-slate-800 dark:bg-slate-900 shadow-sm space-y-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-xs font-bold uppercase tracking-wider mb-2 border border-emerald-200 dark:border-emerald-900/50">
                ✨ Interactive Legal Generators · Word (.docx) & PDF
              </div>
              <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white">
                Statutory Document Drafting Engines
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Full-featured legal draft generators with real-time statutory validation, state stamp duty calculators, live previews, and instant downloads.
              </p>
            </div>
            <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-900/50 whitespace-nowrap">
              Updated October 2026
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Link
              href="/documents/non-disclosure-agreement"
              className="group rounded-2xl border border-slate-200 bg-slate-50/50 p-5 hover:border-blue-500 hover:bg-white hover:shadow-md transition-all dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-blue-500 dark:hover:bg-slate-900 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-blue-600 dark:text-blue-400 mb-2">
                  <span>AGREEMENTS</span>
                  <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-2 py-0.5 rounded text-[10px]">FREE</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors mb-2">
                  Non-Disclosure Agreement (NDA)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mb-3">
                  Unilateral or mutual confidentiality deed with Indian Contract Act Section 27 carve-outs, IP assignment, and state stamp duty guides.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500">
                <span>Contract Act, 1872</span>
                <span className="font-bold text-blue-600 group-hover:translate-x-1 transition-transform">Generate →</span>
              </div>
            </Link>

            <Link
              href="/documents/director-appointment-letter"
              className="group rounded-2xl border border-slate-200 bg-slate-50/50 p-5 hover:border-emerald-500 hover:bg-white hover:shadow-md transition-all dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-emerald-500 dark:hover:bg-slate-900 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-emerald-600 dark:text-emerald-400 mb-2">
                  <span>APPOINTMENTS</span>
                  <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-2 py-0.5 rounded text-[10px]">FREE</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors mb-2">
                  Director Appointment Letter
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mb-3">
                  Letter of appointment for directors &amp; independent directors under Companies Act, 2013 and Schedule IV, with DIR-12 compliance checklist.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500">
                <span>Companies Act, 2013</span>
                <span className="font-bold text-emerald-600 group-hover:translate-x-1 transition-transform">Generate →</span>
              </div>
            </Link>

            <Link
              href="/documents/bank-guarantee"
              className="group rounded-2xl border border-slate-200 bg-slate-50/50 p-5 hover:border-indigo-500 hover:bg-white hover:shadow-md transition-all dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-indigo-500 dark:hover:bg-slate-900 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-400 mb-2">
                  <span>BANKING &amp; FINANCE</span>
                  <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-2 py-0.5 rounded text-[10px]">FREE</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 transition-colors mb-2">
                  Bank Guarantee (BG) Format
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mb-3">
                  Performance, financial &amp; advance payment BG format with Maharashtra Article 34A (July 2026) stamp duty calculator &amp; invocation safeguards.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500">
                <span>Contract Act §126</span>
                <span className="font-bold text-indigo-600 group-hover:translate-x-1 transition-transform">Generate →</span>
              </div>
            </Link>

            <Link
              href="/documents/share-transfer-deed"
              className="group rounded-2xl border border-slate-200 bg-slate-50/50 p-5 hover:border-amber-500 hover:bg-white hover:shadow-md transition-all dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-amber-500 dark:hover:bg-slate-900 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-amber-600 dark:text-amber-400 mb-2">
                  <span>COMPANY DRAFTS</span>
                  <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-2 py-0.5 rounded text-[10px]">FREE</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-amber-600 transition-colors mb-2">
                  Form SH-4 Share Transfer Deed
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mb-3">
                  Physical securities transfer deed under Section 56 with real-time 0.015% Indian Stamp Act calculator and Section 9B(b) compliance.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500">
                <span>Companies Act §56</span>
                <span className="font-bold text-amber-600 group-hover:translate-x-1 transition-transform">Generate →</span>
              </div>
            </Link>

            <Link
              href="/documents/partnership-deed"
              className="group rounded-2xl border border-slate-200 bg-slate-50/50 p-5 hover:border-purple-500 hover:bg-white hover:shadow-md transition-all dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-purple-500 dark:hover:bg-slate-900 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-purple-600 dark:text-purple-400 mb-2">
                  <span>COMMERCIAL CONTRACTS</span>
                  <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-2 py-0.5 rounded text-[10px]">FREE</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-purple-600 transition-colors mb-2">
                  Partnership Deed Format
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mb-3">
                  Partnership deed format aligned with Section 40(b) and the Income-tax Act, 2025 with dynamic partner remuneration &amp; profit ratio rules.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500">
                <span>Partnership Act, 1932</span>
                <span className="font-bold text-purple-600 group-hover:translate-x-1 transition-transform">Generate →</span>
              </div>
            </Link>

            <Link
              href="/documents/board-resolution-for-dividend-declaration"
              className="group rounded-2xl border border-slate-200 bg-slate-50/50 p-5 hover:border-cyan-500 hover:bg-white hover:shadow-md transition-all dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-cyan-500 dark:hover:bg-slate-900 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-cyan-600 dark:text-cyan-400 mb-2">
                  <span>BOARD RESOLUTIONS</span>
                  <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-2 py-0.5 rounded text-[10px]">FREE</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-cyan-600 transition-colors mb-2">
                  Board Resolution: Dividend
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mb-3">
                  Statutory board resolution for interim and final dividend declaration under Section 123 of the Companies Act, 2013 and SS-1.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500">
                <span>Companies Act §123</span>
                <span className="font-bold text-cyan-600 group-hover:translate-x-1 transition-transform">Generate →</span>
              </div>
            </Link>

            <Link
              href="/documents/lease-agreement"
              className="group rounded-2xl border border-slate-200 bg-slate-50/50 p-5 hover:border-orange-500 hover:bg-white hover:shadow-md transition-all dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-orange-500 dark:hover:bg-slate-900 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-orange-600 dark:text-orange-400 mb-2">
                  <span>REAL ESTATE &amp; PROPERTY</span>
                  <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-2 py-0.5 rounded text-[10px]">FREE</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-orange-600 transition-colors mb-2">
                  Rent / Lease Agreement Generator
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mb-3">
                  11-month Leave &amp; License and registered Lease Deed with Maharashtra 0.25% stamp duty calculator &amp; Model Tenancy Act guidance.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500">
                <span>Easements Act §52 / TPA</span>
                <span className="font-bold text-orange-600 group-hover:translate-x-1 transition-transform">Generate →</span>
              </div>
            </Link>

            <Link
              href="/documents/general-power-of-attorney"
              className="group rounded-2xl border border-slate-200 bg-slate-50/50 p-5 hover:border-teal-500 hover:bg-white hover:shadow-md transition-all dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-teal-500 dark:hover:bg-slate-900 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-teal-600 dark:text-teal-400 mb-2">
                  <span>COMMERCIAL CONTRACTS</span>
                  <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-2 py-0.5 rounded text-[10px]">FREE</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-teal-600 transition-colors mb-2">
                  Power of Attorney (GPA &amp; SPA)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mb-3">
                  General &amp; Special Power of Attorney format with Suraj Lamp (2011) title safeguards, Maharashtra Article 48 rules &amp; NRI protocol.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500">
                <span>POA Act, 1882</span>
                <span className="font-bold text-teal-600 group-hover:translate-x-1 transition-transform">Generate →</span>
              </div>
            </Link>
          </div>
        </section>
        
        {/* FEATURED: AI PARAMETRIC DOCUMENT GENERATOR STUDIO */}
        <section className="bg-linear-to-r from-slate-900 via-slate-850 to-blue-950 border border-blue-500/30 rounded-3xl p-6 md:p-8 space-y-6 shadow-2xl">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-bold uppercase tracking-wider mb-2">
                ⚡ Featured AI Studio Generators
              </div>
              <h2 className="text-2xl md:text-3xl font-extrabold text-white">
                Multi-Turn AI Document Generator Studio
              </h2>
              <p className="text-sm text-slate-300 mt-1">
                Structured for professional review and execution in Microsoft Word (<code className="text-amber-300">.docx</code>) compliance documents with dynamic agendas, statutory citations &amp; Bookman Old Style 12pt legal layout.
              </p>
            </div>

            <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 whitespace-nowrap">
              ✓ DOCX Word Export Ready
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {MVP_DOCUMENTS_META.map((doc) => (
              <div
                key={doc.id}
                className="bg-slate-900/90 hover:bg-slate-900 border border-slate-800 hover:border-blue-400/50 rounded-2xl p-5 flex flex-col justify-between transition-all duration-300 hover:shadow-xl group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-blue-400 bg-blue-950 px-2.5 py-0.5 rounded-full border border-blue-800/40">
                      {doc.category}
                    </span>
                    <span className="text-xs text-slate-400">~{doc.estimatedMinutes} min</span>
                  </div>

                  <h3 className="text-lg font-bold text-white group-hover:text-blue-300 transition-colors">
                    {doc.title}
                  </h3>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {doc.shortDescription}
                  </p>

                  <p className="text-xs text-slate-400 font-mono truncate border-t border-slate-800 pt-2">
                    📜 {doc.actReference}
                  </p>
                </div>

                <div className="pt-4">
                  <Link
                    href={`/documents/generator/${doc.id}`}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-md shadow-blue-600/30"
                  >
                    <span>Launch AI Generator →</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Templates by category */}
        {Object.entries(categoryConfig).map(
          ([cat, config]) => {
            const catTemplates = grouped[cat] || []
            if (catTemplates.length === 0) return null
            
            return (
              <section key={cat}>
                {/* Category header */}
                <div className="flex items-center 
                                gap-3 mb-6">
                  <span className="text-3xl">
                    {config.icon}
                  </span>
                  <div>
                    <h2 className="text-2xl font-bold 
                                   text-navy dark:text-white font-heading">
                      {config.label}
                    </h2>
                    <p className="text-slate-500 dark:text-slate-400 text-sm">
                      {config.description}
                    </p>
                  </div>
                  <span className={`ml-auto text-xs 
                    font-bold px-3 py-1 rounded-full 
                    border ${config.color}`}>
                    {catTemplates.length} templates
                  </span>
                </div>

                {/* Template cards grid */}
                <div className="grid grid-cols-1 
                                md:grid-cols-2 
                                lg:grid-cols-3 
                                gap-4">
                  {catTemplates.map((template: any) => (
                    <Link
                      key={template.slug}
                      href={`/documents/${template.slug}`}
                      className="bg-white dark:bg-slate-900 border 
                                 border-slate-200 dark:border-slate-800 
                                 rounded-2xl p-5 
                                 hover:border-amber-400 dark:hover:border-amber-500
                                 hover:shadow-md transition-all duration-200 
                                 flex flex-col justify-between group"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-bold px-2 py-0.5 rounded-sm bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                            {template.category?.replace(/_/g, ' ')}
                          </span>
                          {template.is_free && (
                            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold">
                              FREE
                            </span>
                          )}
                        </div>

                        <h3 className="font-bold text-slate-900 dark:text-white group-hover:text-amber-500 transition-colors mb-2">
                          {template.name}
                        </h3>

                        <p className="text-slate-500 dark:text-slate-400 text-xs line-clamp-2 mb-4">
                          {template.description}
                        </p>
                      </div>

                      <div className="border-t border-slate-100 dark:border-slate-800/80 pt-3 flex items-center justify-between text-xs text-slate-400">
                        <span className="truncate max-w-[200px]">
                          📜 {formatTemplateSource(template.slug || '', template.source || '', template.category || '')}
                        </span>
                        <span className="group-hover:translate-x-1 transition-transform font-bold text-amber-500">
                          Draft →
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )
          }
        )}

        <HubExploreLinks
          title="Related Compliance Tools"
          links={[
            { href: '/tools/fee-calculator', label: 'ROC Fee Calculator', desc: 'Late fees & penalties' },
            { href: '/tools/cin-decoder', label: 'CIN Decoder', desc: 'Decode company CINs' },
            { href: '/calendar', label: 'Compliance Calendar', desc: '90+ deadlines' },
            { href: '/updates', label: 'Latest Updates', desc: 'MCA, SEBI, RBI briefs' },
            { href: '/editorial-policy', label: 'Editorial Policy', desc: 'How we verify content' },
          ]}
          className="mt-12"
        />

      </div>
    </div>
  )
}
