'use client'

import React, { useState } from 'react'
import { Download, ChevronDown, ChevronUp, Percent } from 'lucide-react'

export interface RepoHistoryRow {
  id: string
  meeting_name: string
  meeting_date: string
  repo_rate: string
  sdf_rate?: string | null
  msf_rate?: string | null
  change_amount?: string | null
  change_direction?: string | null
  stance?: string | null
  notes?: string | null
}

function formatChangeText(entry: RepoHistoryRow): string {
  if (entry.change_direction === 'unchanged' || !entry.change_amount) {
    return 'Unchanged'
  }
  const raw = String(entry.change_amount).trim()
  if (entry.change_direction === 'cut' && !raw.startsWith('-') && !raw.startsWith('−')) {
    return `−${raw.replace(/^\+/, '')}`
  }
  return raw
}

export default function RepoRateHistorySection({ history }: { history: RepoHistoryRow[] }) {
  const [expanded, setExpanded] = useState(false)
  const visibleRows = expanded ? history : history.slice(0, 8)
  const hasMore = history.length > 8

  const handleDownloadCsv = () => {
    const headers = [
      'MPC Meeting',
      'Meeting Date',
      'Repo Rate',
      'SDF Rate',
      'MSF / Bank Rate',
      'Change',
      'Policy Stance',
      'Notes',
    ]
    const escapeCsv = (val: string | null | undefined) => {
      const s = String(val ?? '').replace(/"/g, '""')
      return `"${s}"`
    }
    const rows = history.map((entry) => [
      escapeCsv(entry.meeting_name?.replace(/62st/gi, '62nd')),
      escapeCsv(entry.meeting_date),
      escapeCsv(entry.repo_rate),
      escapeCsv(entry.sdf_rate || ''),
      escapeCsv(entry.msf_rate || ''),
      escapeCsv(formatChangeText(entry)),
      escapeCsv(entry.stance || ''),
      escapeCsv(entry.notes || ''),
    ])

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', 'rbi-repo-rate-history-corplawupdates.csv')
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  return (
    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-heading font-bold text-[#0B132B] dark:text-white flex items-center gap-2">
            <Percent className="size-5 text-[#D4AF37]" aria-hidden="true" />
            RBI Repo Rate History — Multi-Year Track Record
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Chronological record of Monetary Policy Committee decisions, rate changes, and policy stances.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0B132B] hover:bg-slate-800 text-[#D4AF37] border border-slate-700 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Download className="size-3.5" aria-hidden="true" />
          Download CSV
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#0B132B] text-white">
              <th className="text-left px-4 py-3 font-semibold text-white">MPC Meeting</th>
              <th className="text-center px-4 py-3 font-semibold text-white">Repo Rate</th>
              <th className="text-center px-4 py-3 font-semibold text-white">Change</th>
              <th className="text-left px-4 py-3 font-semibold text-white">Policy Stance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleRows.map((entry, i) => {
              const changeLabel = formatChangeText(entry)
              const changeColor =
                entry.change_direction === 'hike'
                  ? 'text-rose-700 dark:text-rose-400 font-semibold'
                  : entry.change_direction === 'cut'
                  ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              return (
                <tr
                  key={entry.id}
                  className={i % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50 dark:bg-slate-800/50'}
                >
                  <td className="px-4 py-3 font-medium text-[#0B132B] dark:text-slate-200">
                    {entry.meeting_name?.replace(/62st/gi, '62nd')}
                  </td>
                  <td className="px-4 py-3 text-center font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                    {entry.repo_rate}
                  </td>
                  <td className={`px-4 py-3 text-center tabular-nums ${changeColor}`}>
                    {changeLabel}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{entry.stance}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
        <p className="text-xs text-slate-400 dark:text-slate-500">
          * Historical rates compiled from official RBI Monetary Policy statements and press releases.
        </p>
        {hasMore && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B132B] dark:text-[#D4AF37] hover:underline cursor-pointer self-start sm:self-auto"
          >
            {expanded ? (
              <>
                Show latest 8 rows <ChevronUp className="size-3.5" aria-hidden="true" />
              </>
            ) : (
              <>
                Show full history ({history.length} rows) <ChevronDown className="size-3.5" aria-hidden="true" />
              </>
            )}
          </button>
        )}
      </div>
    </section>
  )
}
