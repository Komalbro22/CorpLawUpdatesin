import React from 'react'
import Link from 'next/link'
import {
  FileText,
  Download,
  Scale,
  ShieldCheck,
  HelpCircle,
  AlertTriangle,
  Building2,
  Clock,
  Sparkles,
  ArrowDown,
} from 'lucide-react'
import JsonLd from '@/components/JsonLd'
import AdSlot from '@/components/AdSlot'
import CopyFormatButton from '@/components/documents/CopyFormatButton'
import DocumentActionExtras from '@/components/documents/DocumentActionExtras'
import {
  renderDocumentMarkdownToHtml,
  renderDocumentToPlainText,
} from '@/lib/documents/placeholder-renderer'
import type { UnifiedDocumentRecord } from '@/lib/unified-documents'

interface UnifiedDocumentShellProps {
  doc: UnifiedDocumentRecord
  h1Override?: string
  heroBadge?: string
  quickAnswerOverride?: string
  whatItIsHtml?: string
  setSteps?: UnifiedDocumentRecord[]
  children?: React.ReactNode // Optional interactive fill-details generator
  customizer?: React.ReactNode
}

export default function UnifiedDocumentShell({
  doc,
  h1Override,
  heroBadge,
  quickAnswerOverride,
  whatItIsHtml,
  setSteps,
  children,
  customizer,
}: UnifiedDocumentShellProps) {
  const heading = h1Override || doc.title
  const quickAnswer =
    quickAnswerOverride ||
    doc.quick_answer ||
    doc.description ||
    `${doc.title} prepared in accordance with ${doc.governing_section || 'applicable Indian corporate law'}.`

  const rawBody = doc.body || ''
  const plainFormatText = renderDocumentToPlainText(rawBody) || doc.description
  const isHtmlBody = /<[a-z][\s\S]*>/i.test(rawBody)
  const renderedMarkdownHtml = !isHtmlBody && rawBody
    ? renderDocumentMarkdownToHtml(rawBody, { highlightPlaceholders: true })
    : ''

  const downloadDocxUrl =
    doc.docx_url || `/api/documents/${doc.slug}/download?format=docx`
  const downloadPdfUrl =
    doc.pdf_url || `/api/documents/${doc.slug}/download?format=pdf`

  const reviewerDisplay =
    doc.reviewer_status === 'signed_off' && doc.reviewer_name
      ? doc.reviewer_name
      : 'Under professional review'

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.corplawupdates.in' },
      { '@type': 'ListItem', position: 2, name: 'Documents', item: 'https://www.corplawupdates.in/documents' },
      {
        '@type': 'ListItem',
        position: 3,
        name: doc.title,
        item: `https://www.corplawupdates.in/documents/${doc.slug}`,
      },
    ],
  }

  const faqSchema =
    doc.faqs && doc.faqs.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: doc.faqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: { '@type': 'Answer', text: f.answer },
          })),
        }
      : null

  return (
    <div className="document-detail-page min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-16">
      <JsonLd id={`doc-breadcrumb-${doc.slug}`} data={breadcrumbSchema} />
      {faqSchema && <JsonLd id={`doc-faq-${doc.slug}`} data={faqSchema} />}

      {/* Breadcrumb */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3">
          <nav className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
            <Link href="/" className="hover:text-[#0B132B] dark:hover:text-white transition-colors">
              Home
            </Link>
            <span>/</span>
            <Link href="/documents" className="hover:text-[#0B132B] dark:hover:text-white transition-colors">
              Documents
            </Link>
            <span>/</span>
            <span className="text-[#0B132B] dark:text-white font-semibold">{doc.title}</span>
          </nav>
        </div>
      </div>

      {/* Navy / Gold Header */}
      <header className="document-detail-hero bg-[#0B132B] text-white border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-md bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30 font-bold">
              {heroBadge || doc.governing_section || 'Indian Corporate Law'}
            </span>
            <span className="text-slate-300">•</span>
            <span className="text-slate-300 font-medium">{doc.version || 'v1.0'}</span>
            {doc.law_as_at && (
              <>
                <span className="text-slate-300">•</span>
                <span className="text-slate-300">Law as at {doc.law_as_at}</span>
              </>
            )}
            {doc.last_verified && doc.reviewer_status === 'signed_off' && (
              <>
                <span className="text-slate-300">•</span>
                <span className="text-emerald-300 font-medium">Last verified {doc.last_verified}</span>
              </>
            )}
          </div>

          <h1 className="text-2xl sm:text-4xl font-heading font-extrabold tracking-tight text-[#00236f] leading-tight">
            {heading}
          </h1>

          {/* 40-60 word self-contained Quick Answer */}
          <div className="document-detail-quick-answer p-4 rounded-xl bg-white/5 border-l-4 border-[#D4AF37] text-sm text-slate-800 leading-relaxed">
            <strong className="text-[#D4AF37]">Quick Answer:</strong> {quickAnswer}
          </div>

          {/* Direct downloads are shown only for unfillable documents; templates must be completed first. */}
          <div className="pt-2 flex flex-wrap items-center gap-3">
            {customizer && (
              <a
                href="#personalise-draft"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/15 text-[#D4AF37] border border-[#D4AF37]/30 text-xs font-bold transition-colors min-h-[44px]"
              >
                <FileText className="size-3.5" aria-hidden="true" />
                Fill details &amp; preview
              </a>
            )}
            {!customizer && (
              <>
                <a
                  href={downloadDocxUrl}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-amber-400 text-[#0B132B] text-xs sm:text-sm font-bold transition-colors shadow-xs min-h-[44px]"
                >
                  <FileText className="size-4" aria-hidden="true" />
                  Download Word (.docx)
                </a>
                <a
                  href={downloadPdfUrl}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs sm:text-sm font-bold transition-colors min-h-[44px]"
                >
                  <Download className="size-4" aria-hidden="true" />
                  Download PDF
                </a>
                <CopyFormatButton text={plainFormatText} />
                <DocumentActionExtras
                  slug={doc.slug}
                  title={doc.title}
                  plainText={plainFormatText}
                  version={doc.version}
                  lawAsAt={doc.law_as_at}
                />
              </>
            )}
            {doc.has_generator && doc.generator_url && !children && !customizer && (
              <Link
                href={doc.generator_url}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/15 text-[#D4AF37] border border-[#D4AF37]/30 text-xs font-bold transition-colors min-h-[44px]"
              >
                <Sparkles className="size-3.5" aria-hidden="true" />
                Customise / Fill Form
              </Link>
            )}
            {children && (
              <a
                href="#customise-generator"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/15 text-[#D4AF37] border border-[#D4AF37]/30 text-xs font-bold transition-colors min-h-[44px]"
              >
                <Sparkles className="size-3.5" aria-hidden="true" />
                Personalise Draft
                <ArrowDown className="size-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        {customizer}
        {/* Primary Interactive Generator Workspace (shown first when available) */}
        {children && (
          <section id="customise-generator" className="scroll-mt-6">
            {children}
          </section>
        )}

        {/* What it is / When needed / Governing section */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-3 shadow-xs">
          <h2 className="text-lg font-heading font-bold text-[#0B132B] dark:text-white flex items-center gap-2">
            <Scale className="size-5 text-[#D4AF37]" aria-hidden="true" />
            Overview &amp; Governing Law
          </h2>
          {whatItIsHtml ? (
            <div
              className="prose prose-sm dark:prose-invert max-w-none text-slate-600 dark:text-slate-300"
              dangerouslySetInnerHTML={{ __html: whatItIsHtml }}
            />
          ) : (
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {doc.description}
            </p>
          )}
          {doc.governing_section && (
            <p className="text-xs font-semibold text-[#0B132B] dark:text-[#D4AF37] pt-1">
              Governing Provision: {doc.governing_section}
            </p>
          )}
        </section>

        {/* Generic Document Set Step List (for API-created & DB sets) */}
        {setSteps && setSteps.length > 0 && (
          <section
            id="set-steps"
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-heading font-bold text-[#0B132B] dark:text-white">
                Included Documents in This Set ({setSteps.length} Steps in Filing Order)
              </h2>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20">
                {setSteps.length}-Step Pack
              </span>
            </div>
            <div className="space-y-3">
              {setSteps.map((step, idx) => (
                <div
                  key={step.slug}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#0B132B] text-[#D4AF37]">
                        Step {step.step_number ?? idx + 1}
                      </span>
                      {step.governing_section && (
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {step.governing_section}
                        </span>
                      )}
                    </div>
                    <h3 className="font-heading font-bold text-base text-[#0B132B] dark:text-white">
                      {step.title}
                    </h3>
                    {step.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                        {step.description}
                      </p>
                    )}
                  </div>
                  <Link
                    href={`/documents/${step.slug}`}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B132B] hover:bg-slate-800 text-[#D4AF37] text-xs font-bold transition-colors"
                  >
                    Open Document →
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Full Format Shown Directly ON the Page in Clean A4 Paper Preview */}
        {!children && !customizer && doc.doc_type !== 'set' && rawBody && (
          <section
            id="direct-format"
            className="bg-slate-100/80 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden"
          >
            <div className="px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-heading font-bold text-[#0B132B] dark:text-white">
                  Document preview
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  A4 page preview · Word and PDF downloads use the same document text.
                </p>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="document-preview-format">A4 · PORTRAIT</span>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-md bg-[#0B132B] text-[#D4AF37]">{doc.version || 'v1.0'}</span>
              </div>
            </div>

            <div className="document-preview-viewport">
              <article className="document-preview-paper" aria-label={`${doc.title} A4 document preview`}>
                {isHtmlBody ? (
                  <div
                    className="document-preview-content prose prose-sm max-w-none font-serif"
                    dangerouslySetInnerHTML={{ __html: rawBody }}
                  />
                ) : (
                  <div
                    className="document-preview-content prose prose-sm max-w-none font-serif"
                    dangerouslySetInnerHTML={{ __html: renderedMarkdownHtml }}
                  />
                )}
              </article>
            </div>
          </section>
        )}

        {/* Document Details & How to File (Markdown) */}
        {doc.details_markdown && doc.details_markdown.trim().length > 0 && (
          <section
            id="document-details"
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs"
          >
            <div
              className="prose prose-sm sm:prose-base dark:prose-invert max-w-none prose-headings:font-heading prose-headings:text-[#0B132B] dark:prose-headings:text-white prose-table:border prose-th:bg-slate-50 dark:prose-th:bg-slate-800 prose-th:p-2.5 prose-td:p-2.5"
              dangerouslySetInnerHTML={{
                __html: renderDocumentMarkdownToHtml(doc.details_markdown, {
                  highlightPlaceholders: false,
                }),
              }}
            />
          </section>
        )}

        {/* Who signs / When filed */}
        <AdSlot variant="display" className="my-8" />
        {(doc.who_signs || doc.when_filed) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {doc.who_signs && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#0B132B] dark:text-[#D4AF37] flex items-center gap-1.5">
                  <Building2 className="size-4" aria-hidden="true" /> Who Signs
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{doc.who_signs}</p>
              </div>
            )}
            {doc.when_filed && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#0B132B] dark:text-[#D4AF37] flex items-center gap-1.5">
                  <Clock className="size-4" aria-hidden="true" /> When Filed / Executed
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{doc.when_filed}</p>
              </div>
            )}
          </div>
        )}

        {/* Common Mistakes */}
        {doc.common_mistakes && doc.common_mistakes.length > 0 && (
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h2 className="text-lg font-heading font-bold text-[#0B132B] dark:text-white flex items-center gap-2">
              <AlertTriangle className="size-5 text-amber-500" aria-hidden="true" />
              Common Mistakes to Avoid
            </h2>
            <div className="space-y-3">
              {doc.common_mistakes.map((m, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 text-sm space-y-1">
                  <p className="font-bold text-slate-900 dark:text-white">{m.mistake}</p>
                  <p className="text-xs text-rose-700 dark:text-rose-400">Impact: {m.consequence}</p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400">Fix: {m.correction}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* FAQs */}
        {doc.faqs && doc.faqs.length > 0 && (
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h2 className="text-lg font-heading font-bold text-[#0B132B] dark:text-white flex items-center gap-2">
              <HelpCircle className="size-5 text-[#D4AF37]" aria-hidden="true" />
              Frequently Asked Questions
            </h2>
            <div className="space-y-3">
              {doc.faqs.map((faq, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                  <p className="font-bold text-sm text-slate-900 dark:text-white mb-1">Q: {faq.question}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">A: {faq.answer}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Footer Block (§2 required fields) */}
        <footer className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-xs text-slate-500 dark:text-slate-400 space-y-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-medium text-slate-700 dark:text-slate-300">
            <span>Version: {doc.version || 'v1.0'}</span>
            <span>•</span>
            <span>Law as at {doc.law_as_at}</span>
            <span>•</span>
            <span>Last verified: {doc.last_verified}</span>
            <span>•</span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="size-3.5 text-[#D4AF37]" aria-hidden="true" />
              Reviewer: {reviewerDisplay}
            </span>
          </div>
          <p className="leading-relaxed">
            Disclaimer: Draft template provided for informational and reference purposes only. Have it reviewed by a qualified Company Secretary or legal counsel before execution or statutory filing.
          </p>
          <div className="pt-1">
            <Link
              href={`/feedback?context=${encodeURIComponent(doc.slug)}`}
              className="font-bold text-[#0B132B] dark:text-[#D4AF37] hover:underline"
            >
              Report an error →
            </Link>
          </div>
        </footer>
      </div>
    </div>
  )
}
