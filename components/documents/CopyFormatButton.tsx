'use client'

import React, { useState } from 'react'
import { Copy, Check } from 'lucide-react'

export default function CopyFormatButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#D4AF37] text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold transition-colors cursor-pointer min-h-[44px]"
    >
      {copied ? (
        <>
          <Check className="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          Copied Format
        </>
      ) : (
        <>
          <Copy className="size-4 text-[#0B132B] dark:text-[#D4AF37]" aria-hidden="true" />
          Copy Format
        </>
      )}
    </button>
  )
}
