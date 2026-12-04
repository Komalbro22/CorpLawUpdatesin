import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'
export const revalidate = 0 // Dynamic request-time generation to keep in exact lockstep with llms.txt and news-sitemap.xml

export async function GET() {
  const BASE_URL = 'https://www.corplawupdates.in'

  let recentUpdates: Array<{ title: string; slug: string; category: string | null; summary: string }> = []
  let rbiRateSummary = '6.00% (SDF 5.75%, MSF/Bank Rate 6.25%, effective 4 Dec 2026)'
  
  if (supabaseAdmin) {
    const [updatesRes, ratesRes] = await Promise.all([
      supabaseAdmin
        .from('updates')
        .select('title, slug, category, summary')
        .eq('hide_from_listings', false)
        .neq('noindex', true)
        .not('published_at', 'is', null)
        .lte('published_at', new Date().toISOString())
        .order('published_at', { ascending: false })
        .limit(200),
      supabaseAdmin
        .from('site_settings')
        .select('key, value')
        .in('key', ['current_repo_rate', 'sdf_rate', 'msf_rate', 'next_mpc_date']),
    ])

    recentUpdates = (updatesRes.data || []) as any[]
    if (ratesRes.data?.length) {
      const m = Object.fromEntries(ratesRes.data.map((r: any) => [r.key, r.value]))
      if (m.current_repo_rate) {
        rbiRateSummary = `${m.current_repo_rate} (SDF ${m.sdf_rate || '5.75%'}, MSF/Bank Rate ${m.msf_rate || '6.25%'}; Next MPC: ${m.next_mpc_date || 'February 3 to 5, 2027'})`
      }
    }
  }

  const updatesList = recentUpdates.length > 0
    ? recentUpdates.map(u => `- [${u.title}](${BASE_URL}/updates/${u.slug}): ${u.summary || `${u.category || 'Corporate law'} update`}`).join('\n')
    : '- [MCA & SEBI Circulars](' + BASE_URL + '/updates): Regulatory compliance updates feed.'

  const content = `# CorpLawUpdates.in — Complete Content Map

## Core Pages
- Homepage: ${BASE_URL}
- All Updates Feed: ${BASE_URL}/updates
- Glossary Directory: ${BASE_URL}/glossary
- Compliance Calendar: ${BASE_URL}/calendar
- Tools Directory: ${BASE_URL}/tools
- Document Generator: ${BASE_URL}/documents
- ROC Fee Calculator: ${BASE_URL}/tools/fee-calculator
- RBI Repo Rate Tracker: ${BASE_URL}/rbi/repo-rate (${rbiRateSummary})

## Regulatory Categories
- Ministry of Corporate Affairs (MCA): ${BASE_URL}/category/mca
- Securities and Exchange Board of India (SEBI): ${BASE_URL}/category/sebi
- Reserve Bank of India (RBI): ${BASE_URL}/category/rbi
- National Company Law Tribunal (NCLT): ${BASE_URL}/category/nclt
- Insolvency & Bankruptcy Code (IBC): ${BASE_URL}/category/ibc
- Foreign Exchange Management Act (FEMA): ${BASE_URL}/category/fema
- Competition Commission of India (CCI): ${BASE_URL}/category/cci
- Labour Law (Ministry of Labour & Employment): ${BASE_URL}/category/labour
- International Financial Services Centres Authority (IFSCA / GIFT City): ${BASE_URL}/category/ifsca
- Taxation (CBDT, CBIC & GST): ${BASE_URL}/category/taxation

## Full Regulatory Articles & Updates (Latest 200)
${updatesList}

## Sitemap & Full Feeds
- XML Sitemap: ${BASE_URL}/sitemap.xml
- RSS Feed: ${BASE_URL}/api/feed.xml
`

  return new NextResponse(content, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
    },
  })
}
