import { MetadataRoute } from 'next'
import { supabaseAdmin } from '@/lib/supabase-server'
import { mcaForms } from '@/data/mca-forms'
import { parseGlossaryMetadata, getGlossaryTotalWordCount, QUALITY_GATE_WORD_COUNT } from '@/lib/content-quality'

export const revalidate = 300 // 5 minutes ISR; instant on-demand via revalidatePath('/sitemap.xml')

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const BASE_URL = 'https://www.corplawupdates.in'

  interface SitemapArticle {
    slug: string
    published_at: string | null
    updated_at: string | null
    category: string | null
    noindex: boolean
    active_banner_id?: string | null
  }

  // Fetch published articles (paginated to handle > 1000 items)
  const articles: SitemapArticle[] = []
  let articlePage = 0
  const pageSize = 1000

  const nowIso = new Date().toISOString()

  while (true) {
    const { data, error } = await supabaseAdmin
      .from('updates')
      .select('slug, published_at, updated_at, category, noindex, active_banner_id')
      .not('published_at', 'is', null)
      .lte('published_at', nowIso)
      .order('published_at', { ascending: false })
      .range(articlePage * pageSize, (articlePage + 1) * pageSize - 1)

    if (error || !data || data.length === 0) break
    articles.push(...(data as SitemapArticle[]).filter(article => !article.noindex))
    if (data.length < pageSize) break
    articlePage++
  }

  // Fetch calendar events
  const { data: compliance_entries } = await supabaseAdmin
    .from('compliance_entries')
    .select('updated_at')
    .eq('is_active', true)
    .order('updated_at', { ascending: false })
    .limit(1)

  const latestCalendarDate = compliance_entries?.[0]?.updated_at 
    ? new Date(compliance_entries[0].updated_at)
    : undefined

  // Fetch verified glossary terms for sitemap SEO indexing
  const { data: glossaryTerms } = await supabaseAdmin
    .from('glossary')
    .select('slug, created_at, definition, extended_note, faqs')
    .eq('is_verified', true)
    .order('term', { ascending: true })

  // Find latest glossary update date
  let glossaryDate: Date | undefined = undefined
  ;(glossaryTerms || []).forEach(g => {
    if (g.created_at) {
      const dt = new Date(g.created_at)
      if (!glossaryDate || dt > glossaryDate) {
        glossaryDate = dt
      }
    }
  })

  const ALL_CATEGORIES = ['mca', 'sebi', 'rbi', 'nclt', 'ibc', 'fema', 'cci', 'labour', 'ifsca', 'taxation']
  const categoryDates: Record<string, Date | undefined> = {}

  ALL_CATEGORIES.forEach(cat => {
    categoryDates[cat] = undefined
  })
  
  let latestArticleDate: Date | undefined = undefined

  if (articles && articles.length > 0) {
    latestArticleDate = new Date(articles[0].updated_at || articles[0].published_at!)
    articles.forEach(article => {
      const artDate = new Date(article.updated_at || article.published_at!)
      if (article.category && !article.noindex) {
        const cat = article.category.toLowerCase()
        if (!categoryDates[cat] || artDate > categoryDates[cat]!) {
          categoryDates[cat] = artDate
        }
      }
    })
  }

  // Fetch active document templates for sitemap SEO indexing
  let docTemplates: any[] = []
  if (supabaseAdmin) {
    const { data } = await supabaseAdmin
      .from('document_templates')
      .select('slug, updated_at')
      .eq('is_active', true)
    docTemplates = data || []
  }

  // Find latest document template date
  let latestDocDate: Date | undefined = undefined
  docTemplates.forEach(d => {
    if (d.updated_at) {
      const dt = new Date(d.updated_at)
      if (!latestDocDate || dt > latestDocDate) {
        latestDocDate = dt
      }
    }
  })

  // Date of board-resolution-dividend in DB for board-resolution-for-dividend-declaration
  const dividendDbTpl = docTemplates.find(d => d.slug === 'board-resolution-dividend')
  const dividendDeclarationDate = dividendDbTpl?.updated_at ? new Date(dividendDbTpl.updated_at) : undefined

  // Forms last modified from data/mca-forms.ts
  const mcaFormsLastMod = new Date('2026-10-02T15:43:00+05:30')

  const staticPages: MetadataRoute.Sitemap = [
    { url: BASE_URL, ...(latestArticleDate ? { lastModified: latestArticleDate } : {}) },
    { url: `${BASE_URL}/updates`, ...(latestArticleDate ? { lastModified: latestArticleDate } : {}) },
    { url: `${BASE_URL}/guides`, ...(latestArticleDate ? { lastModified: latestArticleDate } : {}) },
    { url: `${BASE_URL}/category`, ...(latestArticleDate ? { lastModified: latestArticleDate } : {}) },
    { url: `${BASE_URL}/calendar`, ...(latestCalendarDate ? { lastModified: latestCalendarDate } : {}) },
    { url: `${BASE_URL}/glossary`, ...(glossaryDate ? { lastModified: glossaryDate } : {}) },
    { url: `${BASE_URL}/documents`, ...(latestDocDate ? { lastModified: latestDocDate } : {}) },
    { url: `${BASE_URL}/documents/board-resolution-for-dividend-declaration`, ...(dividendDeclarationDate ? { lastModified: dividendDeclarationDate } : {}) },
    { url: `${BASE_URL}/documents/director-appointment-set`, lastModified: new Date('2026-11-07') },
    { url: `${BASE_URL}/documents/dir-2-consent-format`, lastModified: new Date('2026-11-07') },
    { url: `${BASE_URL}/documents/dir-8-format`, lastModified: new Date('2026-11-07') },
    { url: `${BASE_URL}/documents/mbp-1-format`, lastModified: new Date('2026-11-07') },
    { url: `${BASE_URL}/documents/director-appointment-letter`, lastModified: new Date('2026-11-07') },
    { url: `${BASE_URL}/documents/board-resolution-director-appointment`, lastModified: new Date('2026-11-07') },
    { url: `${BASE_URL}/documents/board-meeting-notice-director-appointment`, lastModified: new Date('2026-11-07') },
    { url: `${BASE_URL}/documents/general-meeting-notice-director-regularisation`, lastModified: new Date('2026-11-07') },
    { url: `${BASE_URL}/documents/ordinary-resolution-director-regularisation`, lastModified: new Date('2026-11-07') },
    { url: `${BASE_URL}/documents/minutes-extracts-director-appointment`, lastModified: new Date('2026-11-07') },
    { url: `${BASE_URL}/documents/register-of-directors-specimen-entry`, lastModified: new Date('2026-11-07') },

    { url: `${BASE_URL}/tools`, ...(latestArticleDate ? { lastModified: latestArticleDate } : {}) },
    { url: `${BASE_URL}/tools/financial-statements` },
    { url: `${BASE_URL}/tools/financial-statements/balance-sheet` },
    { url: `${BASE_URL}/tools/financial-statements/profit-and-loss` },
    { url: `${BASE_URL}/tools/financial-statements/cash-flow-statement` },
    { url: `${BASE_URL}/tools/cin-decoder` },
    { url: `${BASE_URL}/tools/fee-calculator`, lastModified: mcaFormsLastMod },
    { url: `${BASE_URL}/tools/fee-calculator/companies`, lastModified: mcaFormsLastMod },
    { url: `${BASE_URL}/tools/fee-calculator/ibbi` },
    { url: `${BASE_URL}/tools/fee-calculator/llp` },
    { url: `${BASE_URL}/tools/fee-calculator/msme` },
    { url: `${BASE_URL}/tools/roc-tracker` },
    { url: `${BASE_URL}/rbi/repo-rate` },
    { url: `${BASE_URL}/newsletter` },
    { url: `${BASE_URL}/newsletters` },
    { url: `${BASE_URL}/partners` },
    { url: `${BASE_URL}/editorial-policy` },
    { url: `${BASE_URL}/author/komalpreet-singh`, ...(latestArticleDate ? { lastModified: latestArticleDate } : {}) },
    { url: `${BASE_URL}/about` },
    { url: `${BASE_URL}/contact` },
    { url: `${BASE_URL}/privacy-policy` },
    { url: `${BASE_URL}/terms` },
    { url: `${BASE_URL}/disclaimer` },
  ]

  const categoryPages: MetadataRoute.Sitemap = Object.entries(categoryDates).map(([cat, date]) => ({
    url: `${BASE_URL}/category/${cat}`,
    ...(date ? { lastModified: date } : {}),
  }))

  // Fetch active banner URLs for articles that have active_banner_id
  const bannerMap = new Map<string, string>()
  const activeBannerIds = (articles || []).map(a => a.active_banner_id).filter(Boolean) as string[]
  if (activeBannerIds.length > 0 && supabaseAdmin) {
    try {
      const { data: bannerRows } = await supabaseAdmin
        .from('banner_assets')
        .select('id, formats')
        .in('id', activeBannerIds)
      ;(bannerRows || []).forEach(b => {
        if (b.formats?.og_png) {
          bannerMap.set(b.id, b.formats.og_png)
        }
      })
    } catch {
      // Non-blocking
    }
  }

  const articlePages: MetadataRoute.Sitemap = (articles || []).map(article => {
    const rawDate = article.updated_at || article.published_at
    const bannerUrl = article.active_banner_id ? bannerMap.get(article.active_banner_id) : undefined
    return {
      url: `${BASE_URL}/updates/${article.slug}`,
      ...(rawDate ? { lastModified: new Date(rawDate) } : {}),
      ...(bannerUrl ? { images: [bannerUrl] } : {}),
    }
  })

  // Dedicated routes or aliases that must not use dynamic [slug] query or redirect
  // Note: 'board-resolution-dividend' 308 redirects to 'board-resolution-for-dividend-declaration', so it is excluded
  const dedicatedSlugs = new Set([
    'board-resolution-dividend',
    'board-resolution-for-dividend-declaration',
    'director-appointment-letter',
    'board-resolution-director-appointment',
  ])

  // Exclude unbuilt dead slugs returning 404/incomplete until fully developed to protect crawl budget
  const unbuiltSlugs = new Set([
    'joint-venture-agreement',
    'letter-of-credit',
  ])

  // Dedicated generator pages with full legal guides and interactive tools
  const dedicatedDocSlugs = [
    'share-transfer-deed',
    'partnership-deed',
    'non-disclosure-agreement',
    'director-appointment-letter',
    'bank-guarantee',
    'lease-agreement',
    'general-power-of-attorney',
  ]

  const docDatesMap = new Map<string, Date | undefined>()

  ;(docTemplates || []).forEach(d => {
    if (!dedicatedSlugs.has(d.slug) && !unbuiltSlugs.has(d.slug)) {
      docDatesMap.set(d.slug, d.updated_at ? new Date(d.updated_at) : undefined)
    }
  })

  // Ensure all 5 core dedicated generator pages are always present in the sitemap
  dedicatedDocSlugs.forEach(slug => {
    if (!dedicatedSlugs.has(slug) && !docDatesMap.has(slug)) {
      docDatesMap.set(slug, new Date('2026-10-14T22:00:00+05:30'))
    }
  })

  const documentPages: MetadataRoute.Sitemap = Array.from(docDatesMap.entries()).map(([slug, lastModified]) => ({
    url: `${BASE_URL}/documents/${slug}`,
    ...(lastModified ? { lastModified } : {}),
  }))

  const companyFormPages: MetadataRoute.Sitemap = mcaForms.map(form => ({
    url: `${BASE_URL}/tools/fee-calculator/companies/${form.slug}`,
    lastModified: mcaFormsLastMod,
  }))

  const glossaryPages: MetadataRoute.Sitemap = (glossaryTerms || [])
    .filter(g => {
      if (!g.slug) return false
      const parsed = parseGlossaryMetadata(g.extended_note)
      if (parsed.noindex === true) return false
      if (parsed.noindex === false) return true
      const wordCount = getGlossaryTotalWordCount(g)
      return wordCount >= QUALITY_GATE_WORD_COUNT
    })
    .map(g => ({
      url: `${BASE_URL}/glossary/${g.slug}`,
      ...(g.created_at ? { lastModified: new Date(g.created_at) } : {}),
    }))

  // Fetch published newsletter editions for reading page indexing
  let newsletterPages: MetadataRoute.Sitemap = []
  if (supabaseAdmin) {
    try {
      const { data: newsletterRecords } = await supabaseAdmin
        .from('newsletter_pdfs')
        .select('slug, updated_at, created_at')
        .order('week_end', { ascending: false })

      if (newsletterRecords && newsletterRecords.length > 0) {
        newsletterPages = newsletterRecords.map(item => ({
          url: `${BASE_URL}/newsletters/${item.slug}`,
          lastModified: new Date(item.updated_at || item.created_at || Date.now()),
        }))
      }
    } catch {
      // Non-blocking fallback for build step
    }
  }

  return [...staticPages, ...categoryPages, ...articlePages, ...documentPages, ...companyFormPages, ...glossaryPages, ...newsletterPages]
}
