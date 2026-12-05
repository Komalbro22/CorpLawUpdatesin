'use client'

import React, { useState } from 'react'
import { Share2, ImageDown, Check } from 'lucide-react'

interface DocumentActionExtrasProps {
  slug: string
  title: string
  plainText: string
  version?: string
  lawAsAt?: string | null
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = String(text || '').split(/\r?\n/)
  const lines: string[] = []
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('')
      continue
    }
    const words = para.split(/\s+/)
    let current = ''
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word
      if (ctx.measureText(candidate).width > maxWidth && current) {
        lines.push(current)
        current = word
      } else {
        current = candidate
      }
    }
    if (current) lines.push(current)
  }
  return lines
}

export default function DocumentActionExtras({
  slug,
  title,
  plainText,
  version,
  lawAsAt,
}: DocumentActionExtrasProps) {
  const [shared, setShared] = useState(false)
  const [exporting, setExporting] = useState(false)

  const handleShare = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.href : ''
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title, url: shareUrl })
        return
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard && shareUrl) {
        await navigator.clipboard.writeText(shareUrl)
        setShared(true)
        setTimeout(() => setShared(false), 2000)
      }
    } catch {
      // User cancelled share dialog
    }
  }

  const handleDownloadImage = () => {
    if (exporting) return
    setExporting(true)
    try {
      const width = 1240
      const paddingX = 96
      const maxWidth = width - paddingX * 2
      const probe = document.createElement('canvas').getContext('2d')
      if (!probe) return

      probe.font = '24px Georgia, "Times New Roman", serif'
      const bodyLines = wrapCanvasLines(probe, plainText || title, maxWidth).slice(0, 75)
      const headerHeight = 160
      const footerHeight = 90
      const lineHeight = 36
      const height = Math.max(1100, headerHeight + 50 + bodyLines.length * lineHeight + footerHeight)

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      // White A4 background
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, width, height)

      // Navy header band + Gold accent bar
      ctx.fillStyle = '#0B132B'
      ctx.fillRect(0, 0, width, headerHeight)
      ctx.fillStyle = '#D4AF37'
      ctx.fillRect(0, headerHeight - 6, width, 6)

      // Title
      ctx.fillStyle = '#FFFFFF'
      ctx.font = 'bold 34px Georgia, "Times New Roman", serif'
      const titleText = title.length > 64 ? `${title.slice(0, 61)}...` : title
      ctx.fillText(titleText, paddingX, 78)

      // Metadata subtitle
      ctx.fillStyle = '#D4AF37'
      ctx.font = 'bold 20px system-ui, -apple-system, sans-serif'
      const metaParts = ['CorpLawUpdates.in', version || 'v1.0', lawAsAt ? `Law as at ${lawAsAt}` : ''].filter(Boolean)
      ctx.fillText(metaParts.join('  •  '), paddingX, 124)

      // Body text
      ctx.fillStyle = '#0F172A'
      ctx.font = '24px Georgia, "Times New Roman", serif'
      let y = headerHeight + 60
      for (const line of bodyLines) {
        if (line) ctx.fillText(line, paddingX, y)
        y += lineHeight
      }

      // Footer
      ctx.strokeStyle = '#E2E8F0'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(paddingX, height - footerHeight + 16)
      ctx.lineTo(width - paddingX, height - footerHeight + 16)
      ctx.stroke()

      ctx.fillStyle = '#64748B'
      ctx.font = '18px system-ui, -apple-system, sans-serif'
      ctx.fillText(
        `CorpLawUpdates.in/${slug} — Draft reference template; review with your CS/counsel before filing.`,
        paddingX,
        height - 34
      )

      const link = document.createElement('a')
      link.download = `${slug}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleDownloadImage}
        disabled={exporting}
        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs sm:text-sm font-bold transition-colors cursor-pointer min-h-[44px]"
      >
        <ImageDown className="size-4" aria-hidden="true" />
        {exporting ? 'Exporting...' : 'Save as Image'}
      </button>
      <button
        type="button"
        onClick={handleShare}
        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs sm:text-sm font-bold transition-colors cursor-pointer min-h-[44px]"
      >
        {shared ? (
          <>
            <Check className="size-4 text-emerald-400" aria-hidden="true" />
            Link Copied
          </>
        ) : (
          <>
            <Share2 className="size-4" aria-hidden="true" />
            Share
          </>
        )}
      </button>
    </>
  )
}
