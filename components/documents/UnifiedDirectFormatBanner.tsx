import React from 'react'
import Link from 'next/link'
import { FileText, Download, ShieldCheck } from 'lucide-react'
import { getUnifiedDocument } from '@/lib/unified-documents'
import CopyFormatButton from '@/components/documents/CopyFormatButton'
import { htmlToPlainFormatText } from '@/lib/doc-generator/unified-document-compiler'

interface UnifiedDirectFormatBannerProps {
  slug: string
  showFullFormat?: boolean
}

/**
 * Renders the slim direct-download bar (Word .docx, PDF, Copy format) and §2 governance footer
 * for dedicated generator pages. Set showFullFormat={true} only when no interactive generator exists.
 */
export default async function UnifiedDirectFormatBanner({
  slug,
  showFullFormat = false,
}: UnifiedDirectFormatBannerProps) {
  const doc = await getUnifiedDocument(slug)
  if (!doc) return null

  const rawBody = doc.body || ''
  const plainText = htmlToPlainFormatText(rawBody) || doc.description
  const isHtml = /<[a-z][\s\S]*>/i.test(rawBody)
  const docxUrl = doc.docx_url || `/api/documents/${doc.slug}/download?format=docx`
  const pdfUrl = doc.pdf_url || `/api/documents/${doc.slug}/download?format=pdf`
  const reviewerDisplay =
    doc.reviewer_status === 'signed_off' && doc.reviewer_name
      ? doc.reviewer_name
      : 'Under professional review'

  return (
    <section
      id="direct-format"
      className="max-w-5xl mx-auto px-4 sm:px-6 my-8 space-y-6"
    >
      {/* Direct Download & Copy Strip */}
      <div className="rounded-2xl bg-[#0B132B] text-white p-5 sm:p-6 border border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#D4AF37]">
            <span>DIRECT FORMAT ({doc.version || 'v1.0'})</span>
            <span>•</span>
            <span>Law as at {doc.law_as_at}</span>
          </div>
          <p className="font-heading font-bold text-base sm:text-lg text-white">
            Download Blank Format or Copy Directly — No Form Required
          </p>
          <p className="text-xs text-slate-300">
            Bookman Old Style 12pt Word (.docx) &amp; PDF, or use the interactive generator on this page to personalise.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href={docxUrl}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-amber-400 text-[#0B132B] text-xs font-bold transition-colors min-h-[44px]"
          >
            <FileText className="size-4" aria-hidden="true" />
            Word (.docx)
          </a>
          <a
            href={pdfUrl}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold transition-colors min-h-[44px]"
          >
            <Download className="size-4" aria-hidden="true" />
            PDF
          </a>
          <CopyFormatButton text={plainText} />
        </div>
      </div>

      {/* On-page Format Preview (only shown when explicitly requested on non-generator pages) */}
      {showFullFormat && rawBody && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="px-6 py-3.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-heading font-bold text-[#0B132B] dark:text-white">
              {doc.title} — Full Draft Format
            </h2>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {doc.governing_section}
            </span>
          </div>
          <div className="p-6 sm:p-8 overflow-x-auto">
            {isHtml ? (
              <div
                className="prose prose-sm dark:prose-invert max-w-none font-serif leading-relaxed text-slate-800 dark:text-slate-200"
                dangerouslySetInnerHTML={{ __html: rawBody }}
              />
            ) : (
              <pre className="whitespace-pre-wrap font-serif text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {rawBody}
              </pre>
            )}
          </div>
        </div>
      )}

      {/* Governance Footer */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 px-5 py-4 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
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
        <Link
          href={`/feedback?context=${encodeURIComponent(doc.slug)}`}
          className="font-bold text-[#0B132B] dark:text-[#D4AF37] hover:underline"
        >
          Report an error →
        </Link>
      </div>
    </section>
  )
}
