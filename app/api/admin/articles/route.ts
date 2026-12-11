/* eslint-disable react/no-unescaped-entities */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'
import { slugify, calculateReadingTime, extractFirstImage } from '@/lib/utils'
import { submitArticleToIndexNow } from '@/lib/indexnow'
import { submitArticleToGoogleIndexing } from '@/lib/google-indexing'
import { articleSchema } from '@/lib/admin-schemas'
import { revalidateArticleMutation } from '@/lib/content-revalidation'
import { warmUpPublishedArticle } from '@/lib/cache-warmup'
import { evaluateArticleIndexQuality } from '@/lib/content-quality'
import {
  verifyAdminOrKey,
  getIdempotentResponse,
  storeIdempotentResponse,
  logApiAudit,
  getClientIp,
} from '@/lib/api-key-auth'

export const dynamic = 'force-dynamic'

const ALLOWED_ARTICLE_FIELDS = new Set([
  'title', 'slug', 'summary', 'content', 'category', 'is_sponsored', 'sponsor_name',
  'contributor_name', 'contributor_role', 'contributor_url', 'contributor_bio', 'contributor_linkedin_url',
  'hold_external_links', 'hide_from_listings', 'noindex',
  'published_at', 'is_featured', 'effective_date', 'featured_image_url', 'impact_level',
  'source_name', 'source_url', 'sources', 'key_change', 'key_changes', 'tags',
  'views', 'seo_title', 'seo_description', 'quick_answer', 'regulation_ref',
  'last_verified', 'last_amended', 'key_takeaways', 'has_steps', 'steps_json',
  'reading_time',
  // Aliases & editorial helpers
  'key_change_pill', 'tldr', 'last_verified_date',
  'editorial_format', 'article_type', 'format', 'is_guide', 'is_explained'
])

export async function GET(request: NextRequest) {
  const authCheck = await verifyAdminOrKey(request, 'articles:read')
  if (!authCheck.success) {
    return authCheck.response
  }

  try {
    const { searchParams } = new URL(request.url)
    const category = searchParams.get('category')
    const search = searchParams.get('search')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20')))
    const offset = searchParams.has('offset')
      ? Math.max(0, parseInt(searchParams.get('offset') || '0'))
      : (page - 1) * limit
    const status = searchParams.get('status') || 'all'
    const includeBody = searchParams.get('include_body') === 'true'

    const selectCols = includeBody
      ? '*'
      : 'id, title, slug, summary, category, tags, source_url, source_name, published_at, is_featured, created_at, updated_at, views, key_change, effective_date, impact_level, seo_title, seo_description, key_changes, sources, featured_image_url, quick_answer, regulation_ref, last_verified, last_amended, key_takeaways, has_steps, steps_json, reading_time, is_sponsored, sponsor_name, contributor_name, contributor_role, contributor_url, contributor_bio, contributor_linkedin_url, hold_external_links, hide_from_listings, noindex, active_banner_id'

    let query = supabaseAdmin
      .from('updates')
      .select(selectCols, { count: 'exact' })

    if (category === 'Uncategorised') {
      query = query.is('category', null)
    } else if (category) {
      query = query.eq('category', category)
    }
    if (search) {
      query = query.ilike('title', `%${search}%`)
    }
    if (status === 'published') {
      query = query.not('published_at', 'is', null)
    } else if (status === 'draft') {
      query = query.is('published_at', null)
    }

    const from = offset
    const to = from + limit - 1

    query = query.order('created_at', { ascending: false }).range(from, to)

    const { data: articles, count, error } = await query

    if (error) throw error

    const categories = ['MCA', 'SEBI', 'RBI', 'NCLT', 'IBC', 'FEMA', 'CCI', 'LABOUR', 'IFSCA', 'TAXATION']
    const categoryCounts: Record<string, number> = {}

    await Promise.all(
      categories.map(async (cat) => {
        const { count: catCount } = await supabaseAdmin
          .from('updates')
          .select('*', { count: 'exact', head: true })
          .eq('category', cat)
        categoryCounts[cat] = catCount || 0
      })
    )
    const { count: uncategorisedCount } = await supabaseAdmin
      .from('updates')
      .select('*', { count: 'exact', head: true })
      .is('category', null)
    categoryCounts.Uncategorised = uncategorisedCount || 0

    const articlesWithCounts = articles?.map(a => {
      const wordCount = a.content ? a.content.replace(/<[^>]*>/g, '').split(/\s+/).length : 0
      const isGuide = Array.isArray(a.tags) && a.tags.includes('Evergreen Guide')
      const isExplained = Array.isArray(a.tags) && a.tags.includes('Explained')
      const editorial_format = isGuide ? 'guide' : isExplained ? 'explained' : 'standard'
      const { content, ...rest } = a
      return {
        ...rest,
        word_count: wordCount,
        editorial_format,
        is_guide: isGuide,
        is_explained: isExplained,
      }
    })

    return NextResponse.json({
      articles: articlesWithCounts || [],
      items: articlesWithCounts || [],
      total: count || 0,
      categoryCounts,
    })
  } catch (err: unknown) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const authCheck = await verifyAdminOrKey(request, 'articles:write')
  if (!authCheck.success) {
    return authCheck.response
  }

  const idempotencyKey = request.headers.get('idempotency-key')
  const clientIp = getClientIp(request)

  // 1. Check Idempotency Header
  if (idempotencyKey) {
    const cached = await getIdempotentResponse(idempotencyKey, '/api/admin/articles')
    if (cached.exists) {
      return NextResponse.json(cached.responseBody, { status: cached.statusCode || 200 })
    }
  }

  try {
    const rawBody = await request.json()

    // 2. Reject unknown / unrecognized fields
    const unrecognized = Object.keys(rawBody).filter(k => !ALLOWED_ARTICLE_FIELDS.has(k))
    if (unrecognized.length > 0) {
      return NextResponse.json({
        error: {
          code: 'VALIDATION_ERROR',
          message: `Unrecognized field(s): ${unrecognized.map(f => `"${f}"`).join(', ')}. Please refer to the API reference for supported article fields.`
        }
      }, { status: 400 })
    }

    // 3. Map aliases
    if (rawBody.key_change_pill !== undefined && rawBody.key_change === undefined) {
      rawBody.key_change = rawBody.key_change_pill
    }
    if (rawBody.tldr !== undefined && rawBody.key_changes === undefined) {
      rawBody.key_changes = Array.isArray(rawBody.tldr) ? rawBody.tldr : (typeof rawBody.tldr === 'string' ? [rawBody.tldr] : rawBody.tldr)
    }
    if (rawBody.last_verified_date !== undefined && rawBody.last_verified === undefined) {
      rawBody.last_verified = rawBody.last_verified_date
    }

    const parsed = articleSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid article data',
          details: parsed.error.format(),
        }
      }, { status: 400 })
    }
    const body = parsed.data
    const {
      title, slug, summary, content, category, tags,
      source_url, source_name, sources,
      seo_title, seo_description, featured_image_url,
      published_at, is_featured,
      key_change, key_changes, effective_date, impact_level,
      quick_answer, regulation_ref, last_verified, last_amended, key_takeaways, has_steps, steps_json,
      is_sponsored, sponsor_name, contributor_name, contributor_role, contributor_url, contributor_bio, contributor_linkedin_url, hold_external_links, hide_from_listings, noindex
    } = body

    if (!title || !summary) {
      return NextResponse.json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Missing required fields: title and summary',
        }
      }, { status: 400 })
    }

    let finalSlug = slug || slugify(title)
    let isUnique = false
    let attempt = 1

    while (!isUnique && attempt <= 10) {
      const { data } = await supabaseAdmin
        .from('updates')
        .select('slug')
        .eq('slug', finalSlug)
        .single()

      if (!data) {
        isUnique = true
      } else {
        attempt++
        finalSlug = `${slug || slugify(title)}-${attempt}`
      }
    }

    // Normalize tags
    let finalTags: string[] = []
    if (Array.isArray(tags)) {
      finalTags = tags.map((t: any) => String(t).trim()).filter(Boolean)
    } else if (typeof tags === 'string') {
      finalTags = tags.split(',').map((t: string) => t.trim()).filter(Boolean)
    }

    // Resolve editorial format helper (guide / explained / standard)
    const rawFormat = (
      rawBody.editorial_format ||
      rawBody.article_type ||
      rawBody.format ||
      (rawBody.is_guide === true ? 'guide' : rawBody.is_explained === true ? 'explained' : (rawBody.is_guide === false && rawBody.is_explained === false) ? 'standard' : undefined)
    )

    let finalLastVerified = last_verified || null

    if (rawFormat) {
      const norm = String(rawFormat).toLowerCase().trim()
      if (norm === 'guide') {
        finalTags = finalTags.filter(t => t !== 'Evergreen Guide' && t !== 'Explained')
        finalTags.push('Evergreen Guide')
        if (!finalLastVerified) {
          finalLastVerified = new Date().toISOString().split('T')[0]
        }
      } else if (norm === 'explained') {
        finalTags = finalTags.filter(t => t !== 'Evergreen Guide' && t !== 'Explained')
        finalTags.push('Explained')
      } else if (norm === 'standard') {
        finalTags = finalTags.filter(t => t !== 'Evergreen Guide' && t !== 'Explained')
      }
    }

    // Normalize sources
    let finalSources: any = null
    if (Array.isArray(sources)) {
      finalSources = sources.map((s: any) => {
        if (typeof s === 'string') return { name: s, url: s }
        return { name: s?.name || s?.url || '', url: s?.url || '' }
      }).filter((s: any) => s.url)
      if (finalSources.length === 0) finalSources = null
    } else if (typeof sources === 'string' && sources.trim()) {
      finalSources = [{ name: source_name || sources.trim(), url: sources.trim() }]
    }

    // Normalize key_changes
    let finalKeyChanges: string[] | null = null
    if (Array.isArray(key_changes)) {
      finalKeyChanges = key_changes.map((k: any) => typeof k === 'string' ? k.trim() : JSON.stringify(k)).filter(Boolean)
      if (finalKeyChanges.length === 0) finalKeyChanges = null
    } else if (typeof key_changes === 'string' && key_changes.trim()) {
      finalKeyChanges = [key_changes.trim()]
    }

    // Normalize key_takeaways
    let finalKeyTakeaways: string[] | null = null
    if (Array.isArray(key_takeaways)) {
      finalKeyTakeaways = key_takeaways.map((k: any) => typeof k === 'string' ? k.trim() : JSON.stringify(k)).filter(Boolean)
      if (finalKeyTakeaways.length === 0) finalKeyTakeaways = null
    } else if (typeof key_takeaways === 'string' && key_takeaways.trim()) {
      finalKeyTakeaways = [key_takeaways.trim()]
    }

    // 800-Word Quality Gate for Articles
    const quality = evaluateArticleIndexQuality(content, typeof noindex === 'boolean' ? noindex : undefined)
    const finalNoindex = quality.noindex

    // Scope Hard Limit: API keys without `articles:publish` cannot publish on creation
    const canPublish =
      authCheck.auth.type === 'session' ||
      authCheck.auth.key.scopes.includes('articles:publish')
    const effectivePublishedAt = canPublish ? (published_at || null) : null

    const { data: createdArticle, error } = await supabaseAdmin
      .from('updates')
      .insert({
        title: title.trim(),
        slug: finalSlug,
        summary: summary.trim(),
        content: content || '',
        category: category?.trim() || null,
        tags: finalTags,
        source_url: source_url || null,
        source_name: source_name || null,
        sources: finalSources,
        seo_title: seo_title || null,
        seo_description: seo_description || null,
        featured_image_url: featured_image_url || extractFirstImage(content || '') || null,
        published_at: effectivePublishedAt,
        is_featured: is_featured || false,
        is_sponsored: is_sponsored || false,
        sponsor_name: is_sponsored ? sponsor_name?.trim() || null : null,
        contributor_name: contributor_name?.trim() || null,
        contributor_role: contributor_role?.trim() || null,
        contributor_url: contributor_url?.trim() || null,
        contributor_bio: contributor_bio?.trim() || null,
        contributor_linkedin_url: contributor_linkedin_url?.trim() || null,
        hold_external_links: is_sponsored ? hold_external_links || false : false,
        hide_from_listings: hide_from_listings || false,
        noindex: finalNoindex,
        key_change: key_change || null,
        key_changes: finalKeyChanges,
        effective_date: effective_date || null,
        impact_level: impact_level || null,
        quick_answer: quick_answer || null,
        regulation_ref: regulation_ref || null,
        last_verified: finalLastVerified,
        last_amended: last_amended || null,
        key_takeaways: finalKeyTakeaways,
        has_steps: has_steps || false,
        steps_json: steps_json || null,
        reading_time: calculateReadingTime(content || ''),
      })
      .select()
      .single()

    if (error || !createdArticle) {
      console.error('[Admin Articles POST] Insert failed:', error)
      return NextResponse.json({
        error: {
          code: 'DATABASE_ERROR',
          message: error?.message || 'Failed to create article in database',
          details: error,
        }
      }, { status: 400 })
    }

    if (createdArticle?.slug && createdArticle?.published_at && !createdArticle.noindex) {
      try {
        await Promise.allSettled([
          submitArticleToIndexNow(createdArticle.slug),
          submitArticleToGoogleIndexing(createdArticle.slug),
        ])
      } catch (indexErr) {
        console.error('[Article Create] Indexing error:', indexErr)
      }
    }

    revalidateArticleMutation({
      slug: createdArticle?.slug,
      category: category?.trim() || createdArticle?.category,
    })

    if (createdArticle?.slug && createdArticle?.published_at) {
      try {
        await warmUpPublishedArticle(createdArticle.slug)
      } catch (warmupErr) {
        console.error('[Article Create] Cache warmup error:', warmupErr)
      }
    }

    const isGuide = Array.isArray(createdArticle.tags) && createdArticle.tags.includes('Evergreen Guide')
    const isExplained = Array.isArray(createdArticle.tags) && createdArticle.tags.includes('Explained')
    const editorial_format = isGuide ? 'guide' : isExplained ? 'explained' : 'standard'
    const enrichedResponse = {
      ...createdArticle,
      editorial_format,
      is_guide: isGuide,
      is_explained: isExplained,
    }

    // Audit log if key auth
    if (authCheck.auth.type === 'api_key') {
      await logApiAudit({
        keyId: authCheck.auth.key.id,
        keyName: authCheck.auth.key.name,
        action: 'article:create',
        entityType: 'article',
        entityId: createdArticle.id,
        ip: clientIp,
        status: 'success',
        details: { slug: createdArticle.slug, title: createdArticle.title },
      })
    }

    // Store in idempotency cache if header present
    if (idempotencyKey) {
      await storeIdempotentResponse(idempotencyKey, '/api/admin/articles', 201, enrichedResponse)
    }

    return NextResponse.json(enrichedResponse, { status: 201 })
  } catch (err: unknown) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
