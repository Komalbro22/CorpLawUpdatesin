'use client'

import React from 'react'
import { TrendingUp } from 'lucide-react'

export interface HistoryChartPoint {
  id: string
  meeting_name: string
  meeting_date: string
  repo_rate: string
}

interface RepoRateHistoryChartProps {
  history: HistoryChartPoint[]
}

export default function RepoRateHistoryChart({ history }: RepoRateHistoryChartProps) {
  const points = React.useMemo(() => {
    const filtered = [...history]
      .filter((h) => h.meeting_date && h.repo_rate)
      .sort((a, b) => new Date(a.meeting_date).getTime() - new Date(b.meeting_date).getTime())
      .filter((h) => new Date(h.meeting_date).getTime() >= new Date('2024-06-01').getTime())
      .map((h) => ({
        label: h.meeting_name?.replace(/\(.*?\)/g, '').trim() || h.meeting_date,
        date: h.meeting_date,
        rate: parseFloat(String(h.repo_rate).replace('%', '')),
      }))
      .filter((p) => !Number.isNaN(p.rate))

    // Fallback to all valid points if none since June 2024
    if (filtered.length >= 2) return filtered
    return [...history]
      .filter((h) => h.meeting_date && h.repo_rate)
      .sort((a, b) => new Date(a.meeting_date).getTime() - new Date(b.meeting_date).getTime())
      .map((h) => ({
        label: h.meeting_name?.replace(/\(.*?\)/g, '').trim() || h.meeting_date,
        date: h.meeting_date,
        rate: parseFloat(String(h.repo_rate).replace('%', '')),
      }))
      .filter((p) => !Number.isNaN(p.rate))
  }, [history])

  if (points.length < 2) return null

  const width = 760
  const height = 240
  const padLeft = 46
  const padRight = 24
  const padTop = 26
  const padBottom = 42

  const rates = points.map((p) => p.rate)
  const minRate = Math.floor((Math.min(...rates) - 0.35) * 4) / 4
  const maxRate = Math.ceil((Math.max(...rates) + 0.35) * 4) / 4
  const rateSpan = Math.max(0.5, maxRate - minRate)

  const plotW = width - padLeft - padRight
  const plotH = height - padTop - padBottom

  const coords = points.map((p, idx) => {
    const x = padLeft + (idx / Math.max(1, points.length - 1)) * plotW
    const y = padTop + ((maxRate - p.rate) / rateSpan) * plotH
    return { ...p, x, y }
  })

  const pathD = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ')

  const areaD = `${pathD} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`

  const yTicks = [minRate, minRate + rateSpan / 2, maxRate]

  return (
    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-heading font-bold text-[#0B132B] dark:text-white flex items-center gap-2">
            <TrendingUp className="size-5 text-[#D4AF37]" aria-hidden="true" />
            RBI Repo Rate Trend (June 2024 – Present)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Plotted directly from verified MPC policy decisions in the history table below.
          </p>
        </div>
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
          Latest: {coords[coords.length - 1].rate.toFixed(2)}%
        </span>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="RBI Repo Rate historical line chart"
          className="w-full min-w-[460px] h-auto select-none"
        >
          <defs>
            <linearGradient id="repoAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines */}
          {yTicks.map((tick) => {
            const y = padTop + ((maxRate - tick) / rateSpan) * plotH
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800"
                  strokeDasharray="4 4"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 text-[10px] font-medium"
                >
                  {tick.toFixed(2)}%
                </text>
              </g>
            )
          })}

          {/* Area & Line */}
          <path d={areaD} fill="url(#repoAreaGrad)" />
          <path
            d={pathD}
            fill="none"
            stroke="#0B132B"
            strokeWidth="2.5"
            className="dark:stroke-[#D4AF37]"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Data Points & Labels */}
          {coords.map((c, idx) => {
            const isLast = idx === coords.length - 1
            const showLabel = isLast || idx === 0 || idx % Math.max(1, Math.floor(coords.length / 5)) === 0
            return (
              <g key={c.date}>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isLast ? 5 : 3.5}
                  fill={isLast ? '#D4AF37' : '#0B132B'}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                  className="dark:stroke-slate-900"
                >
                  <title>{`${c.label} (${c.date}): ${c.rate.toFixed(2)}%`}</title>
                </circle>
                {showLabel && (
                  <>
                    <text
                      x={c.x}
                      y={c.y - 9}
                      textAnchor="middle"
                      className="fill-slate-700 dark:fill-slate-200 text-[10px] font-bold"
                    >
                      {c.rate.toFixed(2)}%
                    </text>
                    <text
                      x={c.x}
                      y={height - 14}
                      textAnchor="middle"
                      className="fill-slate-400 dark:fill-slate-500 text-[9px]"
                    >
                      {c.date.slice(0, 7)}
                    </text>
                  </>
                )}
              </g>
            )
          })}
        </svg>
      </div>
    </section>
  )
}
