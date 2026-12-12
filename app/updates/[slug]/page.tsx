/* eslint-disable react/no-unescaped-entities */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
import { notFound, permanentRedirect } from 'next/navigation'
import { resolveBase64SlugRedirect } from '@/lib/slug-recovery'
import JsonLd from '@/components/JsonLd'
import BreadcrumbJsonLd from '@/components/BreadcrumbJsonLd'
import type { Metadata } from 'next'
import { supabase } from '@/lib/supabase'
import { UPDATE_DETAIL_COLUMNS, UPDATE_LIST_COLUMNS } from '@/lib/supabase-queries'
import Link from 'next/link'
import Image from 'next/image'
import CategoryBadge from '@/components/CategoryBadge'
import GazetteLedgerRail from '@/components/shared/GazetteLedgerRail'
import MarkdownRenderer from '@/components/MarkdownRenderer'
import ErrorBoundary from '@/components/ErrorBoundary'
import TableOfContents from '@/components/TableOfContents'
import UpdateCard from '@/components/UpdateCard'
import { calculateReadingTime, formatDate, BASE_URL, extractFirstImage } from '@/lib/utils'
import { EDITORIAL_AUTHOR, EDITORIAL_LEAD, getArticleAuthorSchema, getEditorialDesk } from '@/lib/editorial'
import EditorialAuthorCard from '@/components/EditorialAuthorCard'
import { linkGlossaryTerms } from '@/lib/glossaryLinker'
import ViewCounter from '@/components/ViewCounter'
// LiveViewCount import removed — display hidden, ViewCounter still tracks silently
import ArticleActions from '@/components/ArticleActions'
import GooglePreferredSourceButton from '@/components/GooglePreferredSourceButton'
import ReadingProgress from '@/components/ReadingProgress'
import MobileReadingBar from '@/components/MobileReadingBar'
import FontSizeToggle from '@/components/FontSizeToggle'
import WhatsAppFloatingButton from '@/components/WhatsAppFloatingButton'
import WhatsAppArticleEndBox from '@/components/WhatsAppArticleEndBox'

import ArticleImage from '@/components/ArticleImage'
import { getProxiedImageUrl } from '@/lib/image-utils'

import { QuickAnswer } from '@/components/QuickAnswer'
import { AlertCircle, BookOpen, CalendarDays, ChevronDown, Clock3, Eye, FileText, Lightbulb, CheckCircle2, Scale } from 'lucide-react'
import { sanitizeHtml } from '@/lib/sanitize'
import { mcaForms } from '@/data/mca-forms'
import ArticleContextTool from '@/components/ArticleContextTool'
import ReaderFeedback from '@/components/ReaderFeedback'
import AdSlot from '@/components/AdSlot'

const stripHtml = (html: any) => {
  if (!html) return ''
  if (typeof html !== 'string') return String(html)
  return html.replace(/<[^>]*>/g, '').trim()
}

export const revalidate = 3600 // 1 hour fallback; instant on-demand via revalidateArticleMutation

function formatMetaTitle(rawTitle: string): string {
  const clean = rawTitle.replace(/\s+/g, ' ').trim()
  if (clean.length <= 60) {
    return clean
  }
  // Shorten at clean word boundary <= 60 chars to comply with Bing & search engine limits without truncating mid-word
  const truncated = clean.slice(0, 60)
  const lastBoundary = Math.max(
    truncated.lastIndexOf(' '),
    truncated.lastIndexOf(':'),
    truncated.lastIndexOf('—'),
    truncated.lastIndexOf('-')
  )
  if (lastBoundary > 35) {
    return clean.slice(0, lastBoundary).trim()
  }
  return truncated.trim()
}

export async function generateStaticParams() {
  const { data } = await supabase
    .from('updates')
    .select('slug')
    .not('published_at', 'is', null)
    .lte('published_at', new Date().toISOString())
    .order('published_at', { ascending: false })
    .limit(10)
  return (data || []).map((update) => ({ slug: update.slug }))
}

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const decodedSlug = decodeURIComponent((await params).slug)
  
  const { data: update } = await supabase
    .from('updates')
    .select('title, summary, category, published_at, updated_at, tags, slug, seo_title, seo_description, content, featured_image_url, noindex, is_sponsored, contributor_name, contributor_role, contributor_url, contributor_bio, contributor_linkedin_url, active_banner_id')
    .ilike('slug', decodedSlug)
    .not('published_at', 'is', null)
    .lte('published_at', new Date().toISOString())
    .single()

  if (!update) {
    const redirectUrl = await resolveBase64SlugRedirect(decodedSlug)
    if (redirectUrl) {
      permanentRedirect(redirectUrl)
    }
    notFound()
  }

  const canonicalUrl = `https://www.corplawupdates.in/updates/${update.slug}`

  const rawTitle = (update.seo_title || update.title || '').replace(/\s+/g, ' ').trim()
  const titleStr = formatMetaTitle(rawTitle)
  const descStr = stripHtml(update.seo_description || update.summary || '').replace(/\s+/g, ' ').trim()
  const seoDesc = (d: string): string => d.length <= 250 ? d : d.slice(0, 247) + '...'

  let extractedImageUrl = update.featured_image_url || null;
  if (!extractedImageUrl && update.content) {
    const imgMatch = update.content.match(/<img[^>]+src=["']([^"']+)["']/i) || update.content.match(/!\[.*?\]\((.*?)\)/i);
    if (imgMatch && imgMatch[1]) {
      extractedImageUrl = imgMatch[1];
    }
  }

  const imageUrl = extractedImageUrl 
    ? (extractedImageUrl.startsWith('http') ? extractedImageUrl : `https://www.corplawupdates.in${extractedImageUrl}`)
    : `https://www.corplawupdates.in/api/og?title=${encodeURIComponent(update.title)}&category=${encodeURIComponent(update.category || '')}`

  let activeBanner: any = null
  if ((update as any).active_banner_id) {
    const { data: b } = await supabase
      .from('banner_assets')
      .select('formats, alt')
      .eq('id', (update as any).active_banner_id)
      .eq('status', 'active')
      .maybeSingle()
    if (b) activeBanner = b
  }

  const ogImageUrl = activeBanner ? activeBanner.formats.og_png : imageUrl
  const ogAlt = activeBanner ? activeBanner.alt : update.title

  return {
    title: { absolute: titleStr },
    description: seoDesc(descStr),
    keywords: [
      update.category,
      ...(update.tags || []),
      'corporate law India',
      'CS professional',
      'compliance India',
      update.category ? update.category + ' circular 2026' : null,
    ].filter(Boolean) as string[],
    authors: update.is_sponsored && update.contributor_name
      ? [{ name: update.contributor_name }]
      : [{ name: EDITORIAL_AUTHOR.name, url: EDITORIAL_AUTHOR.url }],
    alternates: { canonical: canonicalUrl },
    robots: {
      index: !update.noindex,
      follow: true,
      googleBot: {
        index: !update.noindex,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
    openGraph: {
      title: update.title,
      description: update.summary,
      url: canonicalUrl,
      type: 'article',
      publishedTime: update.published_at || undefined,
      modifiedTime: update.updated_at || update.published_at || undefined,
      section: update.category || undefined,
      tags: update.tags || [],
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: ogAlt,
          type: activeBanner ? 'image/png' : undefined,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: update.title,
      description: update.summary,
      images: [ogImageUrl],
    },
  }
}

function toISTOffset(dateStr?: string | null) {
  if (!dateStr) return undefined;
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const istTime = d.getTime() + (5.5 * 60 * 60 * 1000);
    return new Date(istTime).toISOString().split('.')[0] + '+05:30';
  } catch {
    return dateStr;
  }
}

export default async function SingleUpdatePage({ params }: { params: Promise<{ slug: string }> }) {
    const { data: update } = await supabase
        .from('updates')
        .select(UPDATE_DETAIL_COLUMNS)
        .ilike('slug', decodeURIComponent((await params).slug))
        .not('published_at', 'is', null)
        .lte('published_at', new Date().toISOString())
        .single()

    if (!update) {
      const redirectUrl = await resolveBase64SlugRedirect(decodeURIComponent((await params).slug))
      if (redirectUrl) {
        permanentRedirect(redirectUrl)
      }
      notFound()
    }

    // These fields are now included in UPDATE_DETAIL_COLUMNS — no second query needed
    const geoData = update;

    let activeBanner: any = null
    if ((update as any).active_banner_id) {
      const { data: b } = await supabase
        .from('banner_assets')
        .select('formats, alt')
        .eq('id', (update as any).active_banner_id)
        .eq('status', 'active')
        .maybeSingle()
      if (b) activeBanner = b
    }

    const { data: relatedRes } = update.category
      ? await supabase
          .from('updates')
          .select(UPDATE_LIST_COLUMNS)
          .eq('category', update.category)
          .eq('hide_from_listings', false)
          .neq('slug', update.slug)
          .not('published_at', 'is', null)
          .lte('published_at', new Date().toISOString())
          .order('published_at', { ascending: false })
          .limit(3)
      : { data: [] }

    const related = relatedRes || []

    // Fetch glossary terms for auto-linking (Cached for 24 hours)
    let glossaryTerms = []
    try {
        const glossaryRes = await fetch(
            `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/glossary?select=term,slug,synonyms&is_verified=eq.true`,
            {
                headers: {
                    apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
                    Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!}`
                },
                next: { revalidate: 86400 }
            }
        )
        if (glossaryRes.ok) {
            const rawTerms = await glossaryRes.json()
            glossaryTerms = rawTerms.flatMap((item: any) => {
                const mappings = [{ term: item.term, slug: item.slug, mainTermName: item.term }]
                if (item.synonyms && Array.isArray(item.synonyms)) {
                    item.synonyms.forEach((syn: string) => {
                        const trimmed = syn.trim()
                        if (trimmed && trimmed.toLowerCase() !== item.term.toLowerCase()) {
                            mappings.push({
                                term: trimmed,
                                slug: item.slug,
                                mainTermName: item.term
                            })
                        }
                    })
                }
                return mappings
            })
        }
    } catch (e) {
        console.error('Failed to fetch glossary terms for linking:', e)
    }

    // Apply auto-linking to the content and key changes
    if (glossaryTerms.length > 0) {
        if (update.content) {
            update.content = linkGlossaryTerms(update.content, glossaryTerms)
        }
        if (update.key_change) {
            update.key_change = linkGlossaryTerms(update.key_change, glossaryTerms)
        }
        if (update.key_changes && Array.isArray(update.key_changes)) {
            update.key_changes = update.key_changes.map((kc: any) => typeof kc === 'string' ? linkGlossaryTerms(kc, glossaryTerms) : kc)
        }
    }

    const readTime = calculateReadingTime(update.content || '')
    const formattedDate = formatDate(update.published_at)

    const wordCount = update.content
        ? update.content.replace(/<[^>]*>/g, '').split(/\s+/).length
        : 0

    const tagsList = Array.isArray(update.tags)
        ? update.tags.filter((t: any) => typeof t === 'string' && t.trim())
        : (typeof update.tags === 'string' ? update.tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [])

    const articleUrl = `https://www.corplawupdates.in/updates/${update.slug}`
    const imageUrl = update.featured_image_url || extractFirstImage(update.content || '')
    const breadcrumbItems = [
      { name: 'Home', url: 'https://www.corplawupdates.in' },
      { name: 'Updates', url: 'https://www.corplawupdates.in/updates' },
      ...(update.category ? [{ name: `${update.category.toUpperCase()} Updates`, url: `https://www.corplawupdates.in/category/${update.category.toLowerCase()}` }] : []),
      { name: update.title, url: articleUrl },
    ]

    // Auto-extract FAQs for Search Console Rich Results
    const faqs: { question: string; answer: string }[] = []
    if (update.content) {
        const cleanText = (text: string) => text ? text.replace(/\s+/g, ' ').trim() : ''

        // 1. Try extracting HTML <details><summary> FAQs (used in circular & analysis deep dives)
        const detailsRegex = /<details\b[^>]*>[\s\S]*?<summary\b[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi
        let detailsMatch: RegExpExecArray | null
        while ((detailsMatch = detailsRegex.exec(update.content)) !== null) {
            const rawQ = detailsMatch[1] || ''
            const rawA = detailsMatch[2] || ''
            const q = cleanText(rawQ.replace(/<[^>]*>/g, ''))
            const a = cleanText(rawA.replace(/<[^>]*>/g, ''))
            if (q && a && q.length > 5 && a.length > 5) {
                faqs.push({ question: q, answer: a })
            }
        }

        // 2. Try extracting HTML <h3> or <h4> question headings under a FAQ section
        if (faqs.length === 0) {
            const faqSectionMatch = update.content.match(/<h[23][^>]*>(?:Frequently Asked Questions|FAQs|FAQ)[\s\S]*$/i)
            if (faqSectionMatch) {
                const faqSection = faqSectionMatch[0]
                const headingRegex = /<h[34]\b[^>]*>([\s\S]*?)<\/h[34]>\s*<p\b[^>]*>([\s\S]*?)<\/p>/gi
                let hMatch: RegExpExecArray | null
                while ((hMatch = headingRegex.exec(faqSection)) !== null) {
                    const q = cleanText(hMatch[1].replace(/<[^>]*>/g, ''))
                    const a = cleanText(hMatch[2].replace(/<[^>]*>/g, ''))
                    if (q && a && q.length > 5 && a.length > 5 && (q.includes('?') || /^(what|when|from|where|how|why|is|will|can|does|do|has)/i.test(q))) {
                        faqs.push({ question: q, answer: a })
                    }
                }

                // 2b. Try extracting <p><strong>Question?</strong><br />Answer</p> under the FAQ section
                if (faqs.length === 0) {
                    const pRegex = /<p\b[^>]*>\s*<strong>([\s\S]*?)<\/strong>\s*(?:<br\s*\/?>)?\s*([\s\S]*?)<\/p>/gi
                    let pMatch: RegExpExecArray | null
                    while ((pMatch = pRegex.exec(faqSection)) !== null) {
                        const q = cleanText(pMatch[1].replace(/<[^>]*>/g, ''))
                        const a = cleanText(pMatch[2].replace(/<[^>]*>/g, ''))
                        if (q && a && q.length > 5 && a.length > 5 && (q.includes('?') || /^(what|when|from|where|how|why|is|will|can|does|do|has)/i.test(q))) {
                            faqs.push({ question: q, answer: a })
                        }
                    }
                }

                // 2c. Try extracting <div ...><p ...>Question?</p><p ...>Answer</p></div> under the FAQ section
                if (faqs.length === 0) {
                    const divRegex = /<div\b[^>]*>\s*<p\b[^>]*>([\s\S]*?)<\/p>\s*<p\b[^>]*>([\s\S]*?)<\/p>\s*<\/div>/gi
                    let divMatch: RegExpExecArray | null
                    while ((divMatch = divRegex.exec(faqSection)) !== null) {
                        const q = cleanText(divMatch[1].replace(/<[^>]*>/g, ''))
                        const a = cleanText(divMatch[2].replace(/<[^>]*>/g, ''))
                        if (q && a && q.length > 5 && a.length > 5 && (q.includes('?') || /^(what|when|from|where|how|why|is|will|can|does|do|has|did)/i.test(q))) {
                            faqs.push({ question: q, answer: a })
                        }
                    }
                }
            }
        }

        // 3. If no <details><summary> or <h3> FAQs were found, fallback to text markers (Q1, Q2, Question 1, etc.)
        if (faqs.length === 0) {
            // Convert HTML rich text to plain text, preserving paragraph breaks
            const plainText = update.content
                .replace(/<br\s*\/?>/gi, '\n')
                .replace(/<\/p>|<\/div>|<\/li>|<\/h[1-6]>/gi, '\n')
                .replace(/<[^>]*>/g, '') // Remove all other HTML tags
                .replace(/&nbsp;/g, ' ')
                .replace(/\u00A0/g, ' ')
                
            const markerRegex = /(?:\r?\n|^)\s*((?:Q|Question)\s*\d+[:.\s]+)/gi
            const markers = Array.from(plainText.matchAll(markerRegex)) as any[]

            markers.forEach((marker, i) => {
                const start = (marker.index || 0) + marker[0].length
                const nextMarker = markers[i + 1]
                let end = nextMarker ? (nextMarker.index || plainText.length) : plainText.length

                // If it is the last FAQ, terminate the block early if we find standard post-FAQ headings
                if (!nextMarker) {
                    const endingKeywords = [
                        /(?:\r?\n|^)\s*(?:###?\s*)?Conclusion\b/i,
                        /(?:\r?\n|^)\s*(?:###?\s*)?Disclaimer\b/i,
                        /(?:\r?\n|^)\s*(?:###?\s*)?About the Author\b/i,
                        /(?:\r?\n|^)\s*(?:###?\s*)?Note\b/i,
                        /(?:\r?\n|^)\s*(?:###?\s*)?References?\b/i
                    ]
                    for (const pattern of endingKeywords) {
                        const match = plainText.substring(start).match(pattern)
                        if (match && match.index !== undefined) {
                            end = start + match.index
                            break
                        }
                    }
                }

                const block = plainText.substring(start, end).trim()
                
                // Smart split: Question ends at first '?' or first newline
                let qRaw = ''
                let aRaw = ''
                
                const qEndMatch = block.match(/^(.*?\?)(?:\s+|$)([\s\S]*)$/)
                if (qEndMatch) {
                    qRaw = qEndMatch[1]
                    aRaw = qEndMatch[2]
                } else {
                    const lines = block.split(/\r?\n/)
                    qRaw = lines[0]
                    aRaw = lines.slice(1).join(' ')
                }

                // Include the "Q1" prefix in the question for completeness
                const q = cleanText(marker[1].trim() + ' ' + qRaw)
                const a = cleanText(aRaw)
                
                if (q && a) {
                    faqs.push({ question: q, answer: a })
                }
            })
        }
    }

    let contentPart1 = update.content || ''
    let contentPart2 = ''
    
    // Find if this article is mapped to any form's filingGuides
    // Specific articles can be excluded from the auto-injected promo card per editorial request
    const EXCLUDED_FROM_PROMO_CARD = [
        'mca-extends-annual-filing-deadlines-fy-2025-26',
    ]
    const isPromoExcluded = EXCLUDED_FROM_PROMO_CARD.some(slug => update.slug?.includes(slug))
    const relatedForm = !isPromoExcluded
        ? mcaForms.find(f => f.filingGuides && f.filingGuides.some(g => g.slug.includes(update.slug)))
        : undefined

    // Badge designation logic for Evergreen Guide and Explained articles
    const isEvergreenGuide = tagsList.includes('Evergreen Guide')
    const isExplained = tagsList.includes('Explained')
    const hasGuideBadgeInBody = (update.content || '').includes('EVERGREEN GUIDE')
    const hasExplainedBadgeInBody = (update.content || '').includes('EXPLAINED — Analysis') || (update.content || '').includes('🔍 EXPLAINED')

    let autoBadgeType: 'guide' | 'explained' | null = null
    if (isEvergreenGuide && !hasGuideBadgeInBody) {
        autoBadgeType = 'guide'
    } else if (isExplained && !hasExplainedBadgeInBody) {
        autoBadgeType = 'explained'
    }

    let leadingFeaturedImage: { src: string; alt: string } | null = null
    let fallbackFeaturedImage: string | null = null

    if (update.content) {
        let fullContent = update.content
        
        // Extract embedded <style> blocks so they apply globally across all parts of the article
        const styleMatches = fullContent.match(/<style[\s\S]*?<\/style>/gi)
        let extractedStyles = ''
        if (styleMatches) {
            extractedStyles = styleMatches.join('\n')
            fullContent = fullContent.replace(/<style[\s\S]*?<\/style>/gi, '')
        }
        
        const shouldSplitForInArticleAd = !relatedForm && !update.is_sponsored && readTime >= 3
        if (relatedForm || shouldSplitForInArticleAd) {
            // Strip outer wrapper <div class="..."> if present to avoid breaking HTML tree across split parts
            const cleanContent = fullContent.replace(/^\s*<div\b[^>]*>/i, '').replace(/<\/div>\s*$/i, '')
            const splitIndex = relatedForm ? 3 : 4
            
            const pTags = cleanContent.split('</p>')
            if (pTags.length > splitIndex) {
                contentPart1 = (extractedStyles ? extractedStyles + '\n' : '') + pTags.slice(0, splitIndex).join('</p>') + '</p>'
                contentPart2 = (extractedStyles ? extractedStyles + '\n' : '') + pTags.slice(splitIndex).join('</p>')
            } else {
                const mdParas = cleanContent.split(/\n\n+/)
                if (mdParas.length > splitIndex) {
                    contentPart1 = (extractedStyles ? extractedStyles + '\n' : '') + mdParas.slice(0, splitIndex).join('\n\n') + '\n\n'
                    contentPart2 = (extractedStyles ? extractedStyles + '\n' : '') + mdParas.slice(splitIndex).join('\n\n')
                } else {
                    contentPart1 = (extractedStyles ? extractedStyles + '\n' : '') + cleanContent
                }
            }
        } else {
            contentPart1 = (extractedStyles ? extractedStyles + '\n' : '') + fullContent
        }

        if (contentPart1) {
            const match = contentPart1.match(/^\s*(<img\b[^>]*\/?>)\s*/i)
            if (match) {
                if (activeBanner) {
                    // Suppress duplicate leading image in body when active banner is rendered as top hero
                    contentPart1 = contentPart1.slice(match[0].length)
                } else if (autoBadgeType) {
                    const imgTag = match[1]
                    const srcMatch = imgTag.match(/\bsrc=(["'])([^"']+)\1/i)
                    const altMatch = imgTag.match(/\balt=(["'])([^"']*)\1/i)
                    const rawSrc = srcMatch?.[2]?.trim() || ''
                    // Only allow http(s) or relative paths — never javascript:/data:
                    if (rawSrc && (/^https?:\/\//i.test(rawSrc) || rawSrc.startsWith('/'))) {
                        const proxied = getProxiedImageUrl(rawSrc, 1200) || rawSrc
                        const rawAlt = altMatch?.[2]?.trim() || ''
                        leadingFeaturedImage = {
                            src: proxied,
                            alt: rawAlt || update.title || 'Corporate Law Update',
                        }
                        contentPart1 = contentPart1.slice(match[0].length)
                    }
                }
            }
        }
    }

    fallbackFeaturedImage = !activeBanner && autoBadgeType && !leadingFeaturedImage && update.featured_image_url ? update.featured_image_url : null

    return (
        <div className="min-h-dvh bg-white dark:bg-slate-900">
            <ArticleContextTool 
                title={update.title}
                summary={update.summary}
                category={update.category || ''}
                published_at={update.published_at}
                tags={tagsList}
                slug={update.slug}
                content={update.content}
            />
            <article
              id="article-root"
              className="article-font-md mx-auto w-full max-w-4xl px-3.5 sm:px-4 py-6 sm:py-12 overflow-x-hidden"
            >
                <ReadingProgress />
                <ViewCounter slug={update.slug} />

            {/* Breadcrumb JSON-LD */}
            <BreadcrumbJsonLd items={breadcrumbItems} />

            {/* 1. BREADCRUMB NAV */}
            <nav className="mb-7 flex flex-wrap items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400 print:hidden" aria-label="Breadcrumb">
                <Link href="/" className="hover:text-amber-700 dark:hover:text-amber-400 transition-colors font-medium">Home</Link>
                <span className="text-slate-300 dark:text-slate-700">/</span>
                <Link href="/updates" className="hover:text-amber-700 dark:hover:text-amber-400 transition-colors font-medium">Updates</Link>
                {update.category && <>
                    <span className="text-slate-300 dark:text-slate-700">/</span>
                    <Link href={`/category/${update.category.toLowerCase()}`} className="hover:text-amber-700 dark:hover:text-amber-400 transition-colors font-medium">
                        {update.category === 'TAXATION' ? 'Taxation' : update.category.toUpperCase()}
                    </Link>
                </>}
                <span className="text-slate-300 dark:text-slate-700">/</span>
                <span className="text-navy dark:text-slate-200 font-medium truncate max-w-[240px]">
                    {update.title.length > 45 ? update.title.substring(0, 45) + '...' : update.title}
                </span>
            </nav>

            {/* 2. ARTICLE HEADER */}
            <header className="mb-8">
                {/* Signature Gazette Ledger Rail Accent */}
                <GazetteLedgerRail
                    category={update.category || 'UPDATE'}
                    sectionRef={update.source_name || undefined}
                    isMandatory={update.impact_level === 'high'}
                    className="mb-4"
                />

                <div className="mb-4 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        {update.category && <CategoryBadge category={update.category as any} />}
                        {update.category && <Link
                            href={`/category/${update.category.toLowerCase()}`}
                            className="text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-amber-700 transition-colors uppercase tracking-wider truncate"
                        >
                            {update.category === 'TAXATION' ? 'Taxation' : update.category.toUpperCase()} updates
                        </Link>}
                    </div>
                    {/* Font size toggle - client island */}
                    <div className="shrink-0">
                        <FontSizeToggle />
                    </div>
                </div>

                {/* 1. Article Title */}
                <h1 id="article-title" className="font-heading text-lg sm:text-2xl md:text-[2.2rem] text-navy dark:text-slate-50 font-bold mb-3 sm:mb-4 leading-snug break-words text-balance">
                    {update.title}
                </h1>

                {/* 2. Sponsored byline (only for sponsored articles) */}
                {update.is_sponsored && (
                    <div className="mb-4 flex items-center gap-2.5 rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-900 p-2.5 sm:p-3 text-xs">
                        <span className="flex size-8 items-center justify-center rounded-full bg-violet-700 text-white font-bold text-xs shrink-0">
                            <span className="text-[10px]">SP</span>
                        </span>
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span className="font-bold text-slate-800 dark:text-slate-200">
                                    {update.contributor_name || 'Sponsored contributor'}
                                </span>
                                {update.sponsor_name && (
                                    <>
                                        <span className="text-slate-400 dark:text-slate-600">·</span>
                                        <span className="font-medium text-violet-700 dark:text-violet-300">
                                            Sponsored by {update.sponsor_name}
                                        </span>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* 3. Editorial byline (only for non-sponsored articles) */}
                {!update.is_sponsored && (() => {
                    const desk = getEditorialDesk(update.category);
                    const contributorName = (update as any).contributor_name?.trim();
                    const contributorRole = (update as any).contributor_role?.trim();
                    const contributorUrl = (update as any).contributor_url?.trim();
                    const contributorBio = (update as any).contributor_bio?.trim();
                    const contributorLinkedinUrl = (update as any).contributor_linkedin_url?.trim();
                    return (
                        <div className="mb-4 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 p-2.5 sm:p-3 text-xs space-y-2.5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    <span className="flex size-8 items-center justify-center rounded-full bg-navy dark:bg-slate-800 text-white font-bold text-xs shrink-0 border border-slate-700">KS</span>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                            <Link href="/author/komalpreet-singh" className="font-bold text-slate-800 dark:text-slate-200 hover:text-amber-700 dark:hover:text-amber-400 transition-colors">
                                                {EDITORIAL_LEAD.name}
                                            </Link>
                                            <span className="text-slate-400 dark:text-slate-600">·</span>
                                            <Link href="/editorial-policy" className="font-medium text-slate-600 dark:text-slate-400 hover:text-amber-700 dark:hover:text-amber-400 transition-colors truncate">
                                                {desk.name}
                                            </Link>
                                        </div>
                                        <span className="block text-[11px] text-slate-500 truncate" title={desk.tagline}>{desk.tagline}</span>
                                    </div>
                                </div>
                                {geoData?.last_verified && (
                                    <div className="flex flex-col sm:items-end border-t sm:border-t-0 border-slate-200/60 dark:border-slate-800/60 pt-2 sm:pt-0 shrink-0 whitespace-nowrap">
                                        <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap" suppressHydrationWarning>
                                            Last updated: <span className="tabular-nums font-semibold text-slate-700 dark:text-slate-300">{formatDate(geoData.last_verified)}</span>
                                        </span>
                                    </div>
                                )}
                            </div>
                            {contributorName && (
                                <div className="border-t border-slate-200/70 dark:border-slate-800 pt-2.5 text-xs space-y-1 min-w-0">
                                    <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 leading-relaxed">
                                        <span className="font-semibold text-slate-700 dark:text-slate-300">Expert contributor:</span>
                                        {contributorUrl ? (
                                            <a
                                                href={contributorUrl}
                                                target="_blank"
                                                rel="nofollow noopener"
                                                className="font-bold text-slate-900 dark:text-slate-100 underline decoration-slate-300 dark:decoration-slate-600 hover:text-amber-700 dark:hover:text-amber-400 transition-colors break-words"
                                            >
                                                {contributorName}
                                            </a>
                                        ) : (
                                            <span className="font-bold text-slate-900 dark:text-slate-100 break-words">
                                                {contributorName}
                                            </span>
                                        )}
                                        {contributorRole && (
                                            <>
                                                <span className="text-slate-400 dark:text-slate-600">·</span>
                                                <span className="text-slate-600 dark:text-slate-400 break-words">{contributorRole}</span>
                                            </>
                                        )}
                                    </div>
                                    {contributorBio && (
                                        <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 leading-relaxed break-words">
                                            {contributorBio}
                                        </p>
                                    )}
                                    {(contributorUrl || contributorLinkedinUrl) && (
                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] font-medium">
                                            {contributorUrl && (
                                                <a
                                                    href={contributorUrl}
                                                    target="_blank"
                                                    rel="nofollow noopener"
                                                    className="text-amber-700 dark:text-amber-400 hover:underline"
                                                >
                                                    Website
                                                </a>
                                            )}
                                            {contributorLinkedinUrl && (
                                                <a
                                                    href={contributorLinkedinUrl}
                                                    target="_blank"
                                                    rel="nofollow noopener"
                                                    className="text-amber-700 dark:text-amber-400 hover:underline"
                                                >
                                                    LinkedIn
                                                </a>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })()}

                {/* 3. Meta row */}
                <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:gap-x-4 sm:gap-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    <time className="publish-date inline-flex items-center gap-1.5" dateTime={update.published_at} suppressHydrationWarning>
                        <CalendarDays className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-slate-400" aria-hidden />
                        {formattedDate}
                    </time>
                    <span className="read-count inline-flex items-center gap-1.5">
                        <Clock3 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-slate-400" aria-hidden />
                        {readTime} min read
                    </span>
                    {wordCount > 0 && (
                        <span className="read-count inline-flex items-center gap-1.5" suppressHydrationWarning>
                            <BookOpen className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-slate-400" aria-hidden />
                            {wordCount.toLocaleString('en-IN')} words
                        </span>
                    )}
                    {update.source_name && (
                        <span className="print:hidden text-slate-600 dark:text-slate-300">
                            Source:{' '}
                            {update.source_url ? (
                                <a 
                                    href={update.source_url} 
                                    target="_blank" 
                                    rel="noopener noreferrer" 
                                    aria-label={`Official source: ${update.source_name}`}
                                    className="hover:text-gold underline font-semibold transition-colors"
                                    title={update.source_name}
                                >
                                    {update.source_name.length > 30 ? `${update.source_name.slice(0, 30)}...` : update.source_name}
                                </a>
                            ) : (
                                <span className="font-semibold" title={update.source_name}>
                                    {update.source_name.length > 30 ? `${update.source_name.slice(0, 30)}...` : update.source_name}
                                </span>
                            )}
                        </span>
                    )}
                    {update.effective_date && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-green-100 dark:border-green-900/30 bg-green-50 dark:bg-green-950/20 px-2 py-0.5 text-xs font-medium text-green-700" suppressHydrationWarning>
                            <CalendarDays className="h-3 w-3" aria-hidden />
                            Effective: {formatDate(update.effective_date)}
                        </span>
                    )}
                    {geoData?.last_amended && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 px-2 py-0.5 text-xs font-medium text-slate-600 dark:text-slate-400" suppressHydrationWarning>
                            <Clock3 className="h-3 w-3" aria-hidden />
                            Last amended: {formatDate(geoData.last_amended)}
                        </span>
                    )}
                    {update.impact_level && (
                        <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${
                            update.impact_level === 'high'   ? 'bg-red-100 dark:bg-red-950/30 text-red-700 dark:text-red-400'   :
                            update.impact_level === 'medium' ? 'bg-amber-100 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400' :
                                                               'bg-green-100 dark:bg-green-950/30 text-green-700 dark:text-green-400'
                        }`}>
                            <AlertCircle className="h-3 w-3" aria-hidden />
                            {update.impact_level === 'high'   && 'High impact'}
                            {update.impact_level === 'medium' && 'Medium impact'}
                            {update.impact_level === 'low'    && 'Low impact'}
                        </span>
                    )}
                </div>

                {/* 4. Top compact share actions */}
                <div className="mb-4">
                    <ArticleActions
                        title={update.title}
                        url={`${BASE_URL}/updates/${update.slug}`}
                        slug={update.slug}
                        compact={true}
                    />
                </div>
                
                {/* 5. Legal basis reference */}
                {geoData?.regulation_ref && (
                    <div className="mb-5 flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 shadow-xs">
                        <BookOpen className="h-4 w-4 text-amber-600 shrink-0" aria-hidden />
                        <span><strong className="font-bold">Legal basis:</strong> {geoData.regulation_ref}</span>
                    </div>
                )}

                {/* 6. Unified Executive Summary & Key Changes Card */}
                {(() => {
                    const cat = update.category?.toUpperCase() || 'DEFAULT';
                    let cardStyles = {
                        borderColor: 'border-slate-200',
                        borderLeftColor: 'border-l-gold',
                        bgColor: 'bg-slate-50/50',
                        accentColor: 'text-gold',
                        iconColor: 'text-amber-500',
                        badgeBg: 'bg-amber-50 text-amber-700 border-amber-200/50',
                    };

                    if (cat === 'SEBI') {
                        cardStyles = {
                            borderColor: 'border-emerald-100',
                            borderLeftColor: 'border-l-emerald-500',
                            bgColor: 'bg-emerald-50/30',
                            accentColor: 'text-emerald-600',
                            iconColor: 'text-emerald-500',
                            badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200/50',
                        };
                    } else if (cat === 'MCA') {
                        cardStyles = {
                            borderColor: 'border-blue-100',
                            borderLeftColor: 'border-l-blue-500',
                            bgColor: 'bg-blue-50/30',
                            accentColor: 'text-blue-600',
                            iconColor: 'text-blue-500',
                            badgeBg: 'bg-blue-50 text-blue-700 border-blue-200/50',
                        };
                    } else if (cat === 'RBI') {
                        cardStyles = {
                            borderColor: 'border-violet-100',
                            borderLeftColor: 'border-l-violet-500',
                            bgColor: 'bg-violet-50/30',
                            accentColor: 'text-violet-600',
                            iconColor: 'text-violet-500',
                            badgeBg: 'bg-violet-50 text-violet-700 border-violet-200/50',
                        };
                    } else if (cat === 'NCLT') {
                        cardStyles = {
                            borderColor: 'border-orange-100',
                            borderLeftColor: 'border-l-orange-500',
                            bgColor: 'bg-orange-50/30',
                            accentColor: 'text-orange-600',
                            iconColor: 'text-orange-500',
                            badgeBg: 'bg-orange-50 text-orange-700 border-orange-200/50',
                        };
                    } else if (cat === 'IBC') {
                        cardStyles = {
                            borderColor: 'border-red-100',
                            borderLeftColor: 'border-l-red-500',
                            bgColor: 'bg-red-50/30',
                            accentColor: 'text-red-600',
                            iconColor: 'text-red-500',
                            badgeBg: 'bg-red-50 text-red-700 border-red-200/50',
                        };
                    } else if (cat === 'FEMA') {
                        cardStyles = {
                            borderColor: 'border-teal-100',
                            borderLeftColor: 'border-l-teal-500',
                            bgColor: 'bg-teal-50/30',
                            accentColor: 'text-teal-600',
                            iconColor: 'text-teal-500',
                            badgeBg: 'bg-teal-50 text-teal-700 border-teal-200/50',
                        };
                    } else if (cat === 'LABOUR' || cat === 'LABOUR_LAW' || cat === 'LABOUR LAW') {
                        cardStyles = {
                            borderColor: 'border-amber-100',
                            borderLeftColor: 'border-l-amber-500',
                            bgColor: 'bg-amber-50/30',
                            accentColor: 'text-amber-600',
                            iconColor: 'text-amber-500',
                            badgeBg: 'bg-amber-50 text-amber-700 border-amber-200/50',
                        };
                    } else if (cat === 'IFSCA') {
                        cardStyles = {
                            borderColor: 'border-cyan-100',
                            borderLeftColor: 'border-l-cyan-600',
                            bgColor: 'bg-cyan-50/30',
                            accentColor: 'text-cyan-600',
                            iconColor: 'text-cyan-500',
                            badgeBg: 'bg-cyan-50 text-cyan-700 border-cyan-200/50',
                        };
                    }

                    const hasSummary = !!update.summary;

                    // Collect all key takeaways & key changes points without losing any
                    const allPoints: string[] = [];
                    const seen = new Set<string>();

                    const addPoint = (pt: string) => {
                        if (!pt || typeof pt !== 'string') return;
                        const cleaned = pt.trim().toLowerCase();
                        if (cleaned && !seen.has(cleaned)) {
                            seen.add(cleaned);
                            allPoints.push(pt.trim());
                        }
                    };

                    if (Array.isArray(geoData?.key_takeaways)) {
                        geoData.key_takeaways.forEach(addPoint);
                    }
                    if (Array.isArray(update.key_changes)) {
                        update.key_changes.forEach(addPoint);
                    }
                    if (allPoints.length === 0 && update.key_change) {
                        addPoint(update.key_change);
                    }

                    if (!hasSummary && allPoints.length === 0) return null;

                    return (
                        <section id="executive-summary" aria-label="Executive Summary" className="mb-6">
                            <details open className={`group overflow-hidden rounded-xl border ${cardStyles.borderColor} dark:border-slate-800 border-l-4 ${cardStyles.borderLeftColor} ${cardStyles.bgColor} shadow-xs transition-all duration-200`}>
                                <summary className="cursor-pointer p-3 sm:p-4 font-bold text-navy dark:text-slate-100 flex justify-between items-center gap-2 bg-white dark:bg-slate-900 hover:bg-slate-50/80 dark:hover:bg-slate-800/80 transition-colors list-none [&::-webkit-details-marker]:hidden focus:outline-hidden">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <FileText className={`size-4 sm:size-5 ${cardStyles.iconColor} shrink-0`} aria-hidden="true" />
                                        <span className="font-heading text-xs sm:text-base font-bold text-navy dark:text-white tracking-tight truncate">Executive Summary</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                                        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider ${cardStyles.badgeBg}`}>
                                            <span className="size-1.5 rounded-full bg-current opacity-70" />
                                            Key Takeaways
                                        </span>
                                        <ChevronDown className="size-4 text-slate-400 transition-transform duration-300 group-open:rotate-180 shrink-0" aria-hidden="true" />
                                    </div>
                                </summary>
                                <div className="p-3.5 sm:p-5 border-t border-slate-100 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 backdrop-blur-xs space-y-3.5">
                                    {hasSummary && (
                                        <p id="article-summary" itemProp="abstract" className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
                                            {update.summary}
                                        </p>
                                    )}

                                    {allPoints.length > 0 && (
                                        <ul className="space-y-2.5 list-none pl-0 m-0">
                                            {allPoints.map((point: string, i: number) => (
                                                <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                                                    <CheckCircle2 className={`size-4 mt-0.5 shrink-0 ${cardStyles.iconColor}`} aria-hidden="true" />
                                                    <span dangerouslySetInnerHTML={{ __html: sanitizeHtml(point) }} />
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </details>
                        </section>
                    );
                })()}

                {/* 7. Quick Answer box */}
                {geoData?.quick_answer && (
                    <QuickAnswer answer={geoData.quick_answer} />
                )}
            </header>

            {/* 3. ARTICLE CONTENT (+ sticky sidebar TOC auto-renders at xl) */}
            <div className="mb-12">
                {update.content && <TableOfContents content={update.content} />}
                <ErrorBoundary>
                    <div className="article-content entry-content post-content" suppressHydrationWarning>
                        {activeBanner ? (
                            <div className="mb-6 overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs aspect-video">
                                <img
                                    src={getProxiedImageUrl(activeBanner.formats?.hero_webp || activeBanner.formats?.og_png, 1200) || (activeBanner.formats?.hero_webp || activeBanner.formats?.og_png)}
                                    alt={activeBanner.alt || update.title}
                                    width={1200}
                                    height={675}
                                    fetchPriority="high"
                                    decoding="async"
                                    style={{ aspectRatio: '16/9' }}
                                    className="w-full h-auto aspect-video object-cover rounded-2xl"
                                />
                            </div>
                        ) : (
                            <>
                                {leadingFeaturedImage && (
                                    <div className="mb-6 overflow-hidden rounded-2xl aspect-video">
                                        <img
                                            src={leadingFeaturedImage.src}
                                            alt={leadingFeaturedImage.alt}
                                            width={1200}
                                            height={675}
                                            fetchPriority="high"
                                            decoding="async"
                                            style={{ aspectRatio: '16/9' }}
                                            className="w-full h-auto aspect-video object-cover rounded-2xl"
                                        />
                                    </div>
                                )}
                                {!leadingFeaturedImage && fallbackFeaturedImage && (
                                    <div className="mb-6 overflow-hidden rounded-2xl aspect-video">
                                        <img
                                            src={getProxiedImageUrl(fallbackFeaturedImage, 1200) || fallbackFeaturedImage}
                                            alt={update.title}
                                            width={1200}
                                            height={675}
                                            fetchPriority="high"
                                            decoding="async"
                                            style={{ aspectRatio: '16/9' }}
                                            className="w-full h-auto aspect-video object-cover rounded-2xl border border-slate-200/80 dark:border-slate-800"
                                        />
                                    </div>
                                )}
                            </>
                        )}

                        {autoBadgeType === 'guide' && (
                            <aside
                                aria-label="Editorial Designation: Evergreen Guide"
                                className="my-6 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent dark:from-amber-500/20 dark:via-amber-500/10 dark:to-transparent p-4 text-xs sm:text-sm text-slate-800 dark:text-slate-200 shadow-xs"
                            >
                                <div className="flex items-start gap-2.5">
                                    <span className="text-lg shrink-0 leading-none" aria-hidden="true">📘</span>
                                    <div className="leading-relaxed font-medium">
                                        <strong className="font-heading font-bold text-navy dark:text-amber-400 tracking-wide uppercase">
                                            EVERGREEN GUIDE
                                        </strong>{' '}
                                        — A complete step-by-step guide, not a news update. Checked against official sources. Last verified:{' '}
                                        <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                                            {formatDate(update.last_verified || update.updated_at || update.published_at)}
                                        </span>.
                                    </div>
                                </div>
                            </aside>
                        )}

                        {autoBadgeType === 'explained' && (
                            <aside
                                aria-label="Editorial Designation: Explained"
                                className="my-6 rounded-xl border border-sky-500/40 bg-gradient-to-r from-sky-500/10 via-sky-500/5 to-transparent dark:from-sky-500/20 dark:via-sky-500/10 dark:to-transparent p-4 text-xs sm:text-sm text-slate-800 dark:text-slate-200 shadow-xs"
                            >
                                <div className="flex items-start gap-2.5">
                                    <span className="text-lg shrink-0 leading-none" aria-hidden="true">🔍</span>
                                    <div className="leading-relaxed font-medium">
                                        <strong className="font-heading font-bold text-navy dark:text-sky-400 tracking-wide uppercase">
                                            EXPLAINED
                                        </strong>{' '}
                                        — Analysis and observation on a widely discussed development. Facts are drawn from official records; views expressed are analysis, not legal advice.
                                    </div>
                                </div>
                            </aside>
                        )}

                        {update.slug?.includes('dir-12') && (
                            <aside
                                aria-label="Document Set Cross-Reference"
                                className="my-6 rounded-xl border-2 border-blue-500/30 bg-blue-50/70 dark:bg-blue-950/20 p-5 text-sm text-slate-800 dark:text-slate-200 shadow-sm"
                            >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div>
                                        <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 block mb-1">
                                            Complete Secretarial Document Pack
                                        </span>
                                        <h4 className="font-bold text-base text-foreground">
                                            Need the underlying board resolutions, DIR-2, DIR-8 & MBP-1 forms?
                                        </h4>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            Get the verified 11-step Director Appointment Document Set with Bookman Old Style Word & PDF downloads.
                                        </p>
                                    </div>
                                    <Link
                                        href="/documents/director-appointment-set"
                                        className="inline-flex shrink-0 items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition-colors"
                                    >
                                        View Director Appointment Set →
                                    </Link>
                                </div>
                            </aside>
                        )}

                        <MarkdownRenderer content={contentPart1} enableGazetteDownloadPrompt sponsoredLinks={!!update.is_sponsored} holdExternalLinks={!!update.hold_external_links} />
                        
                        {relatedForm && (
                            <div className="my-8 sm:my-10 bg-[#0F172A] rounded-2xl p-5 sm:p-8 flex flex-col items-center text-center shadow-lg border border-slate-800 clear-both">
                                <span className="text-3xl sm:text-4xl mb-3" aria-hidden>🧮</span>
                                <h3 className="text-lg sm:text-2xl font-bold text-white mb-2 sm:mb-3">
                                    Calculate Your {relatedForm.formNumber} Fee & Penalty
                                </h3>
                                <p className="text-slate-300 text-xs sm:text-base max-w-lg mb-6 sm:mb-8 leading-relaxed">
                                    Use our free calculator to get the exact filing fee and late penalty for your company in under 30 seconds.
                                </p>
                                <Link 
                                    href={`/tools/fee-calculator/companies/${relatedForm.slug}`}
                                    className="bg-[#1D4ED8] hover:bg-blue-600 text-white font-bold py-2.5 sm:py-3 px-6 sm:px-8 rounded-xl transition-colors inline-block w-full sm:w-auto text-xs sm:text-sm"
                                >
                                    Open {relatedForm.formNumber} Fee Calculator →
                                </Link>
                                {/* 10E SEO Rule: Contextual Link within the widget block */}
                                <p className="sr-only">
                                    <a href={`/tools/fee-calculator/companies/${relatedForm.slug}`}>{relatedForm.formNumber} fee calculator</a>
                                </p>
                            </div>
                        )}

                        {(update.slug?.includes('ibbi-reg-47b') || update.slug?.includes('liquidation-forms-fee') || update.slug?.includes('delayed-liquidation')) && (
                            <div className="my-8 sm:my-10 bg-linear-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-5 sm:p-8 flex flex-col items-center text-center shadow-xl border border-indigo-900/60 clear-both not-prose">
                                <span className="text-3xl sm:text-4xl mb-3" aria-hidden>⚖️</span>
                                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold mb-3 border border-emerald-500/30">
                                    <span>Circular No. IBBI/LIQ/107/2026 Compliance</span>
                                </div>
                                <h3 className="text-lg sm:text-2xl font-bold text-white mb-2">
                                    Calculate Your Regulation 47B Delayed Filing Fee
                                </h3>
                                <p className="text-slate-300 text-xs sm:text-base max-w-xl mb-6 leading-relaxed">
                                    Calculate the exact delayed fee for Form LIQ-1 to LIQ-4 (₹500/month + 18% GST) due on or before 30.09.2026, or compute Liquidator remuneration slabs.
                                </p>
                                <Link 
                                    href="/tools/fee-calculator/ibbi"
                                    className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2.5 sm:py-3.5 px-6 sm:px-8 rounded-xl transition-all shadow-lg inline-block w-full sm:w-auto text-xs sm:text-sm"
                                >
                                    Open IBBI Regulation 47B Fee Calculator →
                                </Link>
                                <p className="sr-only">
                                    <a href="/tools/fee-calculator/ibbi">IBBI Regulation 47B Liquidation Fee Calculator</a>
                                </p>
                            </div>
                        )}
                        
                        {!update.is_sponsored &&
                            !(update.slug?.includes('ibbi-reg-47b') || update.slug?.includes('liquidation-forms-fee') || update.slug?.includes('delayed-liquidation')) &&
                            contentPart2 && (
                            <AdSlot variant="in-article" />
                        )}

                        {contentPart2 && <MarkdownRenderer content={contentPart2} enableGazetteDownloadPrompt sponsoredLinks={!!update.is_sponsored} holdExternalLinks={!!update.hold_external_links} />}
                    </div>
                </ErrorBoundary>

                {/* Sponsored Disclosure (appears at end for sponsored articles) */}
                {update.is_sponsored && <div className="my-6 rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-950 dark:border-violet-900 dark:bg-violet-950/30 dark:text-violet-100">
                    <span className="inline-flex rounded-md bg-violet-700 px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-white">Sponsored</span>
                    {update.sponsor_name && <p className="mt-2 font-semibold">Sponsored by {update.sponsor_name}</p>}
                    <p className="mt-2">This is a sponsored article. CorpLawUpdates does not necessarily endorse the views or services mentioned. This is general information, not legal advice.</p>
                </div>}

                {/* E-E-A-T Editorial Desk Card (only for non-sponsored articles) */}
                {!update.is_sponsored && <EditorialAuthorCard category={update.category || undefined} articleTitle={update.title} />}

                {/* Statutory Legal Disclaimer Box (E-E-A-T & Regulatory Compliance) */}
                <div className="my-6 rounded-2xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/20 p-5 sm:p-6 text-xs text-amber-950 dark:text-amber-200 leading-relaxed shadow-xs">
                    <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-300 text-sm mb-2">
                        <Scale className="size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                        <span>Statutory &amp; Regulatory Disclaimer</span>
                    </div>
                    <p>
                        The regulatory analysis and statutory interpretations published on CorpLawUpdates.in are compiled exclusively for educational, academic, and professional informational reference. This publication does not constitute formal legal opinion, chartered accountancy certification, or professional corporate secretarial advice. While reasonable editorial care is exercised to verify content against primary gazettes and regulator notifications, applicability varies by individual corporate structure and statutory threshold. Readers and compliance officers are advised to consult a qualified Company Secretary (CS), Chartered Accountant (CA), or Legal Practitioner before executing statutory filings or corporate decisions.
                    </p>
                </div>
                
                {/* Bottom Share Buttons */}
                <div className="mt-6 border-t border-slate-100 dark:border-slate-800 pt-4 print:hidden">
                    <ArticleActions
                        title={update.title}
                        url={`${BASE_URL}/updates/${update.slug}`}
                        slug={update.slug}
                    />
                </div>
            </div>

            {/* End-of-article WhatsApp Channel Box */}
            <WhatsAppArticleEndBox />

            {/* 4. SOURCE ATTRIBUTION */}
            {(() => {
                const normalizedSources = Array.isArray(update.sources)
                    ? update.sources.map((s: any) => typeof s === 'string' ? { name: s, url: s } : { name: s?.name || s?.url || '', url: s?.url || '' }).filter((s: any) => s.url)
                    : []

                if (!update.source_url && normalizedSources.length === 0) return null

                return (
                    <div className="print:hidden">
                        <div className="mb-8 flex flex-col gap-2 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-4">
                            <span className="text-slate-600 dark:text-slate-300 font-semibold text-sm">Sources</span>
                            <ul className="space-y-1">
                                {update.source_name && update.source_url && (
                                    <li>
                                        <a
                                            href={update.source_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            aria-label={`Official source: ${update.source_name}`}
                                            className="text-gold font-bold hover:text-amber-600 transition-colors underline break-all text-sm"
                                        >
                                            {update.source_name}
                                        </a>
                                    </li>
                                )}
                                {normalizedSources.map((src: any, i: number) => (
                                    <li key={i}>
                                        <a
                                            href={src.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            aria-label={src.name || 'Official source document'}
                                            className="text-gold font-bold hover:text-amber-600 transition-colors underline break-all text-sm"
                                        >
                                            {src.name || src.url}
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                )
            })()}

            {/* Reader Feedback */}
            <div className="print:hidden min-h-[90px]">
                <ReaderFeedback
                    contextType="article"
                    contextTitle={update.title}
                    contextUrl={`${BASE_URL}/updates/${update.slug}`}
                />
            </div>

            {/* 5. TAGS */}
            {tagsList && tagsList.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4 mb-6 print:hidden">
                    <span className="text-xs text-slate-600 dark:text-slate-400 self-center mr-1 font-medium">Tags:</span>
                    {tagsList.map((tag: string) => (
                        <Link
                            key={tag}
                            href={`/updates?search=${encodeURIComponent(tag.trim())}`}
                            className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 px-3 py-1 text-xs text-slate-600 dark:text-slate-400 transition-all duration-200 hover:border-amber-300 hover:bg-amber-50 dark:hover:bg-slate-800 hover:text-amber-700 dark:hover:text-amber-400 hover:shadow-xs"
                        >
                            #{tag.trim()}
                        </Link>
                    ))}
                </div>
            )}

            <div id="article-end" className="h-4" aria-hidden />

            {/* Google Preferred Source Callout Banner */}
            <div className="my-8 print:hidden min-h-[140px]">
                <GooglePreferredSourceButton variant="banner" location="article_bottom_banner" slug={update.slug} />
            </div>

            {!update.is_sponsored && (
                <AdSlot variant="display" />
            )}

            {/* 6. RELATED UPDATES */}
            {related.length > 0 && (
                <section className="pt-10 border-t border-slate-200 dark:border-slate-800 print:hidden min-h-[360px]">
                    <h2 className="text-xl font-heading font-bold text-navy dark:text-white mb-6">Related Updates</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        {related.map((rel: any, i: number) => (
                            <UpdateCard key={rel.id} update={rel} animationDelay={i * 60} />
                        ))}
                    </div>
                </section>
            )}

            {/* 7. INTERNAL LINKS - SEO */}
            <div className="mt-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-5 print:hidden">
                <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-navy dark:text-white">
                    <BookOpen className="h-4 w-4 text-amber-600" aria-hidden />
                    {update.category ? `Browse More ${update.category === 'TAXATION' ? 'Taxation' : update.category.toUpperCase()} Updates` : 'Browse More Updates'}
                </h2>
                <div className="flex flex-wrap gap-2">
                    {[
                        ...(update.category ? [{ label: `All ${update.category === 'TAXATION' ? 'Taxation' : update.category.toUpperCase()} Updates`, href: `/category/${update.category.toLowerCase()}` }] : []),
                        { label: 'All Updates', href: '/updates' },
                        { label: 'Compliance Calendar', href: '/calendar' },
                        { label: 'Newsletter', href: '/newsletter' },
                    ].map(link => (
                        <Link
                            key={link.href}
                            href={link.href}
                            className="text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-navy dark:text-slate-200 px-3 py-1.5 rounded-lg hover:border-amber-400 hover:text-amber-700 dark:hover:text-amber-400 transition-colors"
                        >
                            {link.label} <span aria-hidden>{'->'}</span>
                        </Link>
                    ))}
                </div>
            </div>

            {/* 8. ARTICLE JSON-LD — enriched with summary, key changes, source */}
            <JsonLd data={{
              '@context': 'https://schema.org',
              '@type': 'NewsArticle',
              headline: update.title,
              description: update.summary,
              abstract: update.summary,
              speakable: {
                '@type': 'SpeakableSpecification',
                cssSelector: ['#article-title', '#article-summary']
              },
              url: articleUrl,
              datePublished: toISTOffset(update.published_at),
              dateModified: toISTOffset(update.updated_at || update.published_at),
              author: update.is_sponsored
                ? (update.contributor_name
                    ? { '@type': 'Person', name: update.contributor_name }
                    : { '@type': 'Organization', name: 'CorpLawUpdates.in' })
                : getArticleAuthorSchema(update.category),
              ...(!update.is_sponsored && (update as any).contributor_name?.trim() ? {
                contributor: {
                  '@type': 'Person',
                  name: (update as any).contributor_name.trim(),
                  ...((update as any).contributor_role?.trim() ? { jobTitle: (update as any).contributor_role.trim() } : {}),
                  ...((update as any).contributor_url?.trim() ? { url: (update as any).contributor_url.trim() } : {}),
                  ...((update as any).contributor_linkedin_url?.trim() ? { sameAs: [(update as any).contributor_linkedin_url.trim()] } : {}),
                },
              } : {}),
              publisher: {
                '@type': 'Organization',
                '@id': 'https://www.corplawupdates.in/#organization',
                name: 'CorpLawUpdates.in',
                url: 'https://www.corplawupdates.in',
                logo: { '@type': 'ImageObject', url: 'https://www.corplawupdates.in/icon.png' },
              },
              mainEntityOfPage: { '@type': 'WebPage', '@id': articleUrl },
              articleSection: update.category,
              keywords: [
                ...(update.tags || []),
                update.category,
                update.category ? `${update.category} circular` : null,
                update.category ? `${update.category} notification` : null,
                'India corporate law',
              ].join(', '),
              inLanguage: 'en-IN',
              isAccessibleForFree: true,
              ...(activeBanner ? {
                image: [
                  {
                    '@type': 'ImageObject',
                    url: activeBanner.formats.og_png,
                    width: 1200,
                    height: 630,
                    caption: activeBanner.alt,
                  }
                ]
              } : imageUrl ? { 
                image: [
                  { 
                    '@type': 'ImageObject', 
                    url: imageUrl,
                    width: 1200,
                    height: 675
                  }
                ] 
              } : {}),
              ...(update.source_url ? { citation: { '@type': 'CreativeWork', name: update.source_name || 'Official Source', url: update.source_url } } : {}),
              ...(update.effective_date ? { temporal: update.effective_date } : {}),
            }} />

            {/* Key changes as ItemList for AI indexing */}
            {(() => {
              const normalizedKeyChanges = Array.isArray(update.key_changes)
                ? update.key_changes.map((k: any) => typeof k === 'string' ? k : JSON.stringify(k)).filter(Boolean)
                : (typeof update.key_changes === 'string' && update.key_changes.trim() ? [update.key_changes.trim()] : [])

              if (!update.key_change && normalizedKeyChanges.length === 0) return null

              return (
                <JsonLd data={{
                  '@context': 'https://schema.org',
                  '@type': 'ItemList',
                  name: `Key Changes — ${update.title}`,
                  description: `Key regulatory changes from: ${update.title}`,
                  numberOfItems: (update.key_change ? 1 : 0) + normalizedKeyChanges.length,
                  itemListElement: [
                    ...(update.key_change ? [{
                      '@type': 'ListItem',
                      position: 1,
                      name: stripHtml(update.key_change)
                    }] : []),
                    ...normalizedKeyChanges.map((kc: string, i: number) => ({
                      '@type': 'ListItem',
                      position: (update.key_change ? 2 : 1) + i,
                      name: stripHtml(kc),
                    }))
                ].filter(Boolean),
                }} />
              )
            })()}
            {/* 10. FAQ SCHEMA — for Google Search Console Rich Results */}
            {faqs.length > 0 && (
              <JsonLd data={{
                '@context': 'https://schema.org',
                '@type': 'FAQPage',
                mainEntity: faqs.map(f => ({
                  '@type': 'Question',
                  name: f.question,
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: f.answer,
                  },
                })),
              }} />
            )}

            {/* 11. HOWTO SCHEMA */}
            {geoData?.has_steps && Array.isArray(geoData.steps_json) && geoData.steps_json.length > 0 && (
              <JsonLd data={{
                '@context': 'https://schema.org',
                '@type': 'HowTo',
                name: update.title,
                description: update.summary,
                step: geoData.steps_json.map((step: any, i: number) => ({
                  '@type': 'HowToStep',
                  position: i + 1,
                  name: step.heading || `Step ${i + 1}`,
                  text: step.description || '',
                }))
              }} />
            )}
            {/* Floating WhatsApp Channel Button (Appears on scroll >= 400px, dismissible for 30 days, mobile ad-safe) */}
            <WhatsAppFloatingButton />
            {/* Mobile Reading Navigation Bar (TOC drawer, font adjuster, progress) */}
            <MobileReadingBar title={update.title} />
        </article>
      </div>
    )
}
