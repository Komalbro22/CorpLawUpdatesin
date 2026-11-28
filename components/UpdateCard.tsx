'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { UpdateListItem } from '@/types'
import { formatDate, calculateReadingTime, extractFirstImage } from '@/lib/utils'
import CategoryBadge from '@/components/CategoryBadge'
import GazetteLedgerRail from '@/components/shared/GazetteLedgerRail'
import ArticleImage from '@/components/ArticleImage'
import { ArrowUpRight, Clock } from 'lucide-react'

const categoryBorderColor: Record<string, string> = {
  MCA: 'border-t-blue-600',
  SEBI: 'border-t-emerald-600',
  RBI: 'border-t-violet-600',
  NCLT: 'border-t-orange-600',
  IBC: 'border-t-red-600',
  FEMA: 'border-t-teal-600',
  CCI: 'border-t-indigo-600',
  LABOUR: 'border-t-amber-600',
  IFSCA: 'border-t-cyan-700',
  TAXATION: 'border-t-rose-700',
}

interface UpdateCardProps {
  update: UpdateListItem
  showExcerpt?: boolean
  animationDelay?: number
  priority?: boolean
  showLastVerified?: boolean
}

export default function UpdateCard({
  update,
  showExcerpt = true,
  animationDelay = 0,
  priority = false,
  showLastVerified = false,
}: UpdateCardProps) {
  const imageUrl =
    (update as any).active_banner?.formats?.hero_webp ||
    (update as any).active_banner?.formats?.og_png ||
    update.featured_image_url ||
    extractFirstImage(update.content || '')

  const [isNew, setIsNew] = useState(false)

  useEffect(() => {
    if (update.published_at) {
      const diffMs = Date.now() - new Date(update.published_at).getTime()
      setIsNew(diffMs > 0 && diffMs < 3 * 24 * 60 * 60 * 1000)
    }
  }, [update.published_at])

  const borderColor = categoryBorderColor[update.category || ''] || 'border-t-slate-300'

  const impactStyles: Record<string, string> = {
    high: 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300 border border-red-200',
    medium: 'bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-300',
    low: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200',
  }

  const impactLabels: Record<string, string> = {
    high: 'High impact',
    medium: 'Medium impact',
    low: 'Lower impact',
  }

  return (
    <Link
      href={`/updates/${update.slug}`}
      prefetch={false}
      style={{ '--delay': `${animationDelay}ms`, transform: 'translate3d(0, 0, 0)' } as React.CSSProperties}
      className={`animate-fade-up group flex h-full flex-col overflow-hidden rounded-xl border border-slate-200/90 dark:border-slate-800/90 border-t-[3px] bg-white dark:bg-slate-900 shadow-card ring-1 ring-slate-900/4 dark:ring-white/4 ${borderColor} transition-[transform,box-shadow,border-color] duration-200 ease-out focus:outline-hidden focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 motion-safe:hover:-translate-y-1 hover:border-amber-400/40 dark:hover:border-amber-400/30 hover:shadow-card-hover hover:shadow-glow-gold-sm`}
    >
      <span className="relative block w-full aspect-video overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0">
        <ArticleImage
          src={imageUrl}
          alt={update.title}
          category={update.category || 'UPDATE'}
          priority={priority}
        />
      </span>

      <span className="block p-5 flex flex-col flex-1">
        {/* Signature Gazette Ledger Rail */}
        <GazetteLedgerRail
          category={update.category || 'UPDATE'}
          sectionRef={update.source_name || undefined}
          isMandatory={update.impact_level === 'high'}
        />

        <span className="mb-3 flex items-center gap-2 flex-wrap">
          {update.category && <CategoryBadge category={update.category} />}
          {update.is_sponsored && (
            <span className="rounded-md bg-violet-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-800 ring-1 ring-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:ring-violet-900">
              Sponsored
            </span>
          )}
          {isNew && (
            <span className="badge-pulse rounded-md bg-amber-100 dark:bg-amber-900/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 dark:text-amber-400 ring-1 ring-amber-300 dark:ring-amber-900/50">
              New
            </span>
          )}
          {update.impact_level && (
            <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${impactStyles[update.impact_level]}`}>
              {impactLabels[update.impact_level]}
            </span>
          )}
        </span>

        <h3 className="font-heading text-[1.08rem] font-bold text-navy dark:text-white mb-2 line-clamp-2 group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors leading-snug text-balance">
          {update.title}
        </h3>

        {showExcerpt && (
          <p className="text-slate-600 dark:text-slate-400 text-sm mb-4 line-clamp-2 leading-relaxed text-pretty">
            {update.summary}
          </p>
        )}

        <span className="mt-auto flex items-end justify-between gap-4 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="min-w-0 flex flex-col gap-0.5">
            {update.source_name && (
              <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                {update.source_name}
              </p>
            )}
            <span className="flex items-center gap-2 flex-wrap">
              {showLastVerified ? (
                <span suppressHydrationWarning className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-200/80 dark:border-amber-900/50 tabular-nums">
                  <span className="size-1.5 rounded-full bg-amber-500" />
                  Last verified: {formatDate(update.last_verified || update.published_at)}
                </span>
              ) : (
                <>
                  {update.published_at && (
                    <span suppressHydrationWarning className="font-medium text-slate-600 dark:text-slate-400 tabular-nums">{formatDate(update.published_at)}</span>
                  )}
                  {update.effective_date && (
                    <span suppressHydrationWarning className="text-[10px] bg-emerald-50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-400 px-2 py-0.5 rounded-md font-bold whitespace-nowrap border border-emerald-200 dark:border-emerald-900/30 tabular-nums">
                      Eff. {formatDate(update.effective_date)}
                    </span>
                  )}
                </>
              )}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            <span className="flex items-center gap-1 whitespace-nowrap rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              <Clock className="size-3 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <span className="tabular-nums">{update.reading_time || calculateReadingTime(update.content || update.summary || '')}</span> min
            </span>
            <span className="hidden size-7 items-center justify-center rounded-md bg-navy dark:bg-slate-800 text-white dark:text-slate-200 transition-colors group-hover:bg-amber-600 dark:group-hover:bg-amber-500 sm:flex">
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </span>
          </span>
        </span>
      </span>
    </Link>
  )
}
