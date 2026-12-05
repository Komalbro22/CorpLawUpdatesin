import Link from 'next/link'
import { Metadata } from 'next'
import RegisteredOfficeClient from '../RegisteredOfficeClient'

export const metadata: Metadata = {
  title: 'Board Resolution for Registered Office Change — Customise & Generate | CorpLawUpdates.in',
  alternates: {
    canonical: 'https://www.corplawupdates.in/documents/board-resolution-registered-office-change',
  },
}

export default function CustomisePage() {
  return (
    <main className="min-h-dvh bg-slate-50 dark:bg-slate-950 pb-16">
      <div className="bg-[#0B132B] text-white border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <Link
            href="/documents/board-resolution-registered-office-change"
            className="text-xs sm:text-sm font-bold text-[#D4AF37] hover:underline"
          >
            ← Back to Board Resolution for Registered Office Change Format &amp; Guide
          </Link>
          <span className="text-xs text-slate-300">Interactive Customiser</span>
        </div>
      </div>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8">
        <RegisteredOfficeClient />
      </div>
    </main>
  )
}
