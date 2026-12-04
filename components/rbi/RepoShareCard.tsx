'use client'

import React from 'react'
import { Download, Share2 } from 'lucide-react'

interface RepoShareCardProps {
  repoRate: string
  sdfRate: string
  msfRate: string
  stance: string
  effectiveDateLabel: string
  nextMpcDate: string
}

export default function RepoShareCard({
  repoRate,
  sdfRate,
  msfRate,
  stance,
  effectiveDateLabel,
  nextMpcDate,
}: RepoShareCardProps) {
  const pageUrl = 'https://www.corplawupdates.in/rbi/repo-rate'
  const shareText = `RBI Policy Rates (${effectiveDateLabel}): Repo Rate ${repoRate}, SDF ${sdfRate}, MSF & Bank Rate ${msfRate} (${stance}). Next MPC: ${nextMpcDate}. Track live:`

  const handleDownloadCard = () => {
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 630
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Background
    ctx.fillStyle = '#0B132B'
    ctx.fillRect(0, 0, 1200, 630)

    // Gold top accent bar
    ctx.fillStyle = '#D4AF37'
    ctx.fillRect(0, 0, 1200, 10)

    // Brand header
    ctx.fillStyle = '#D4AF37'
    ctx.font = 'bold 24px sans-serif'
    ctx.fillText('CORPLAWUPDATES.IN · OFFICIAL RBI MPC SNAPSHOT', 64, 78)

    ctx.fillStyle = '#94A3B8'
    ctx.font = '22px sans-serif'
    ctx.fillText(`Effective: ${effectiveDateLabel} · RBI Press Release 2026-2027/1638`, 64, 116)

    // Big Repo Rate
    ctx.fillStyle = '#FFFFFF'
    ctx.font = 'bold 132px sans-serif'
    ctx.fillText(repoRate, 64, 290)

    ctx.fillStyle = '#D4AF37'
    ctx.font = 'bold 34px sans-serif'
    ctx.fillText('Current Policy Repo Rate', 64, 342)

    // Metric boxes
    const metrics = [
      { label: 'SDF (Floor)', value: sdfRate },
      { label: 'MSF / Bank Rate', value: msfRate },
      { label: 'Policy Stance', value: stance },
    ]
    metrics.forEach((m, i) => {
      const x = 64 + i * 365
      const y = 395
      ctx.fillStyle = '#152042'
      ctx.fillRect(x, y, 340, 130)
      ctx.strokeStyle = '#334155'
      ctx.lineWidth = 2
      ctx.strokeRect(x, y, 340, 130)

      ctx.fillStyle = '#94A3B8'
      ctx.font = 'bold 18px sans-serif'
      ctx.fillText(m.label.toUpperCase(), x + 22, y + 42)

      ctx.fillStyle = '#FFFFFF'
      ctx.font = 'bold 32px sans-serif'
      ctx.fillText(m.value, x + 22, y + 92)
    })

    // Footer
    ctx.fillStyle = '#94A3B8'
    ctx.font = '20px sans-serif'
    ctx.fillText(`Next MPC Meeting: ${nextMpcDate}  |  www.corplawupdates.in/rbi/repo-rate`, 64, 582)

    const link = document.createElement('a')
    link.download = `rbi-repo-rate-${repoRate.replace('%', '')}-dec-2026.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  return (
    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0B132B] dark:text-[#D4AF37]">
          <Share2 className="size-3.5" aria-hidden="true" />
          Shareable Rate Card
        </div>
        <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
          RBI Repo Rate {repoRate} · SDF {sdfRate} · MSF/Bank Rate {msfRate}
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Download a clean rate snapshot card for WhatsApp groups, LinkedIn, or X, or share this tracker directly.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={handleDownloadCard}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#0B132B] hover:bg-slate-800 text-[#D4AF37] border border-slate-700 transition-colors cursor-pointer"
        >
          <Download className="size-3.5" aria-hidden="true" />
          Download Card (PNG)
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${pageUrl}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
        >
          WhatsApp
        </a>
        <a
          href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(pageUrl)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white border border-slate-700 transition-colors"
        >
          Share on X
        </a>
      </div>
    </section>
  )
}
