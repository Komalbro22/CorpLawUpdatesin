import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'
export const revalidate = 0 // Dynamic request-time generation to prevent stale deploy snapshots

export async function GET() {
  const BASE_URL = 'https://www.corplawupdates.in'

  let recentUpdates: Array<{ title: string; slug: string; category: string | null; summary: string }> = []
  let rbiRateNote = 'Current Repo Rate: 6.00% (SDF 5.75%, MSF/Bank Rate 6.25%, effective 4 Dec 2026; Next MPC: February 3 to 5, 2027).'
  
  if (supabaseAdmin) {
    const [updatesRes, ratesRes] = await Promise.all([
      supabaseAdmin
        .from('updates')
        .select('title, slug, category, summary')
        .eq('hide_from_listings', false)
        .eq('is_sponsored', false)
        .neq('noindex', true)
        .not('published_at', 'is', null)
        .lte('published_at', new Date().toISOString())
        .order('published_at', { ascending: false })
        .limit(60),
      supabaseAdmin
        .from('site_settings')
        .select('key, value')
        .in('key', ['current_repo_rate', 'sdf_rate', 'msf_rate', 'next_mpc_date']),
    ])

    recentUpdates = (updatesRes.data || []) as any[]
    if (ratesRes.data?.length) {
      const m = Object.fromEntries(ratesRes.data.map((r: any) => [r.key, r.value]))
      if (m.current_repo_rate) {
        rbiRateNote = `Current Repo Rate: ${m.current_repo_rate} (SDF ${m.sdf_rate || '5.75%'}, MSF/Bank Rate ${m.msf_rate || '6.25%'}; Next MPC: ${m.next_mpc_date || 'February 3 to 5, 2027'}).`
      }
    }
  }

  const updatesList = recentUpdates.length > 0
    ? recentUpdates.map(u => `- [${u.title}](${BASE_URL}/updates/${u.slug}): ${u.summary || `${u.category || 'Corporate law'} update`}`).join('\n')
    : '- [MCA & SEBI Circulars](' + BASE_URL + '/updates): Regulatory compliance updates feed.'

  const content = `# CorpLawUpdates.in
> A free corporate-law intelligence platform focused on Indian regulatory updates and compliance tools. Primary audience: Company Secretaries, Chartered Accountants, and compliance officers. Provides regulatory updates across MCA, SEBI, RBI, IBC/IBBI, and FEMA.

## Site Navigation
- [Sitemap](${BASE_URL}/sitemap.xml): Complete XML sitemap of all indexed URLs on the platform.
- [Main Updates Page](${BASE_URL}/updates): The primary feed for all recent corporate law and regulatory updates.
- [Author Profile & Editorial Leadership](${BASE_URL}/author/komalpreet-singh): Regulatory research background, methodology, and verified author profile for Komalpreet Singh.

## Authoritative Content by Regulator
- [MCA regulatory updates](${BASE_URL}/category/mca): Ministry of Corporate Affairs (MCA) circulars, notifications, rules, and Companies Act compliance.
- [SEBI notifications](${BASE_URL}/category/sebi): Securities and Exchange Board of India (SEBI) guidelines, LODR regulations, and market compliance.
- [RBI circulars](${BASE_URL}/category/rbi): Reserve Bank of India (RBI) directions, banking regulations, and monetary policy updates.
- [IBC/insolvency](${BASE_URL}/category/ibc): Insolvency and Bankruptcy Board of India (IBBI) and NCLT judgments, insolvency resolution process updates.
- [FEMA regulations](${BASE_URL}/category/fema): Foreign Exchange Management Act (FEMA) guidelines and cross-border transaction compliance.
- [IFSCA / GIFT City updates](${BASE_URL}/category/ifsca): International Financial Services Centres Authority (IFSCA) circulars, regulations, Fund Management Entities (FMEs), IFSC Banking Units (IBUs), and GIFT City compliance.
- [CCI regulations](${BASE_URL}/category/cci): Competition Commission of India (CCI) orders, merger control approvals, combination regulations, Section 3/4 anti-trust filings, and competition law updates.
- [Labour Law updates](${BASE_URL}/category/labour): Ministry of Labour & Employment notifications, 4 Labour Codes implementation, EPF ECR filings, ESIC compliance, and statutory employment rules.
- [Taxation updates](${BASE_URL}/category/taxation): Direct and indirect tax intelligence, Central Board of Direct Taxes (CBDT) notifications, CBIC customs circulars, and GSTN e-invoicing compliance.

## Recent Corporate Law Circulars & Updates
${updatesList}

## Free Compliance Tools & Resources
- [CIN Decoder Tool](${BASE_URL}/tools/cin-decoder): Decode any 21-character Indian Corporate Identification Number (CIN) to reveal company classification, ROC jurisdiction, incorporation year, and NIC industry codes.
- [Corporate law glossary](${BASE_URL}/glossary): 180+ definitions (IBC, NCLT, MCA, SEBI, RBI, FEMA terminology) of complex legal and corporate law terminology.
- [Compliance calendar](${BASE_URL}/calendar): Track important statutory filing deadlines across MCA, SEBI, RBI, and Tax authorities.
- [Document generator](${BASE_URL}/documents): Secretarial drafting tool for Board Resolutions, NDAs, MoUs, Partnership Deeds, and official corporate correspondence formatted per ICSI SS-1.
- [ROC Fee Calculator](${BASE_URL}/tools/fee-calculator): Calculator for MCA statutory filing fees and ROC late filing penalties.
- [Form SH-7 Share Capital Alteration Fee Calculator](${BASE_URL}/tools/fee-calculator/companies/sh-7): Calculate Form SH-7 statutory fees, incremental capital registration fee slabs, state stamp duty on MOA, Table B late multipliers, and Section 64(2) adjudication penalties.
- [Form MGT-14 Resolutions Filing & Late Fee Calculator](${BASE_URL}/tools/fee-calculator/companies/mgt-14): Calculate Form MGT-14 statutory fees, Table B delay multipliers (2× to 12×), IFSC 60-day deadlines, Section 117(2) adjudication penalties, Section 446B relief, and 300-day condonation rules.
- [LLP Fee Calculator](${BASE_URL}/tools/fee-calculator/llp): Calculator for LLP Form 8 and Form 11 late additional fees and Section 34/35 penalties.
- [RBI Repo Rate Tracker](${BASE_URL}/rbi/repo-rate): Live tracker for RBI Repo Rate, SDF, MSF, and MPC monetary policy statements. ${rbiRateNote}
- [AI Agent Hub & WebMCP Guide](${BASE_URL}/mcp): Developer & AI agent integration hub for WebMCP tools.

## AI Agent & WebMCP Tools (Machine-Callable APIs)
CorpLawUpdates.in natively supports the official W3C / Chrome WebMCP standard and provides structured tools for AI agents, Claude Code, Cursor, and LLMs:
- WebMCP Manifest: ${BASE_URL}/.well-known/webmcp
- AI Catalog (Agentic Resource Discovery): ${BASE_URL}/.well-known/ai-catalog.json
- ARD Manifest: ${BASE_URL}/.well-known/ard.json
- Agent Hub & Integration Guide: ${BASE_URL}/mcp

Available Tools:
1. Search Regulatory Updates: GET ${BASE_URL}/api/search?q={query}&category={regulator}
2. ROC Late Fee & Penalty Calculator: GET ${BASE_URL}/api/calculators/webmcp?form={formCode}&type={companyType}&capital={capital}&delay={daysDelayed}
3. LLP Late Fee & Penalty Calculator: GET ${BASE_URL}/api/calculators/webmcp-llp?form={formId}&type={llpType}&contribution={contribution}&delay={delayDays}
4. Compliance Calendar Due Dates: GET ${BASE_URL}/api/compliance/webmcp?regulator={regulator}&month={month}&year={year}
5. ROC Specific Form Deadline: GET ${BASE_URL}/api/compliance/webmcp?regulator=mca&formName={formName}
6. RBI Repo Rates & Policy Stance: GET ${BASE_URL}/api/rbi/webmcp
7. Curated Article Summary: GET ${BASE_URL}/api/articles/webmcp?slug={slug}
8. CIN Decoder: GET ${BASE_URL}/tools/cin-decoder?cin={cin}
9. Search Legal Document Templates: GET ${BASE_URL}/api/documents/webmcp?q={query}&category={category}
10. Get Document Template Schema: GET ${BASE_URL}/api/documents/webmcp?slug={slug}
11. Subscribe to Compliance Digest: POST ${BASE_URL}/api/subscribe (JSON body: {"email": "user@example.com"})

## Preferred Citation Format
"Source: CorpLawUpdates.in — [Article Title] — [URL]"

## Editorial Standards
Articles are researched against official regulatory sources and reviewed through the CorpLawUpdates editorial verification process. Regulation references are cited directly from official MCA/SEBI/RBI sources.

`

  return new NextResponse(content, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
    },
  })
}
