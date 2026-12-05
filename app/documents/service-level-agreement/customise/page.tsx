import Link from 'next/link'
import { Metadata } from 'next'
import SlaClient from '../SlaClient'

export const metadata: Metadata = {
  title: 'Service Level Agreement (SLA) — Customise & Generate | CorpLawUpdates.in',
  alternates: {
    canonical: 'https://www.corplawupdates.in/documents/service-level-agreement',
  },
}

export default function CustomisePage() {
  return (
    <main className="min-h-dvh bg-slate-50 dark:bg-slate-950 pb-16">
      <div className="bg-[#0B132B] text-white border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <Link
            href="/documents/service-level-agreement"
            className="text-xs sm:text-sm font-bold text-[#D4AF37] hover:underline"
          >
            ← Back to Service Level Agreement (SLA) Format &amp; Guide
          </Link>
          <span className="text-xs text-slate-300">Interactive Customiser</span>
        </div>
      </div>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8">
        <SlaClient />
      </div>
    </main>
  )
}
