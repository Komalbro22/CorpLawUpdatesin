import { Metadata } from 'next'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { REPO_RATE_HISTORY_COLUMNS } from '@/lib/supabase-queries'
import RepoEmiCalculator from '@/components/rbi/RepoEmiCalculator'
import RepoRateHistoryChart from '@/components/rbi/RepoRateHistoryChart'
import RepoRateHistorySection, { type RepoHistoryRow } from '@/components/rbi/RepoRateHistorySection'
import RepoRateAlertSignup from '@/components/rbi/RepoRateAlertSignup'
import RepoShareCard from '@/components/rbi/RepoShareCard'
import JsonLd from '@/components/JsonLd'
import AdSlot from '@/components/AdSlot'
import {
  Landmark,
  TrendingDown,
  Calendar,
  Building2,
  HelpCircle,
  FileText,
  ExternalLink,
  ShieldCheck,
  ArrowRight,
  Layers,
  CheckCircle2,
  Clock,
  Calculator,
  Info,
  BookOpen
} from 'lucide-react'

export const revalidate = 300 // 5 minutes fallback

const RBI_PR_URL = 'https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx'
const LATEST_PR_NUMBER = '2026-2027/1638'
const EFFECTIVE_DATE_LABEL = '4 December 2026'
const EFFECTIVE_SHORT_LABEL = '4 Dec 2026'
const NEXT_MPC_DECISION_DATE = '2027-02-05'
const NEXT_MPC_DECISION_LABEL = '5 February 2027'
const NEXT_MPC_SHORT_LABEL = '5 Feb 2027'
const MINUTES_RELEASE_LABEL = '18 December 2026'

async function getRateSettings() {
  const { data } = await supabase
    .from('site_settings')
    .select('key, value')
    .in('key', [
      'current_repo_rate',
      'current_repo_rate_date',
      'next_mpc_date',
      'mpc_stance',
      'sdf_rate',
      'msf_rate',
    ])

  const settings: Record<string, string> = {}
  data?.forEach((row) => {
    settings[row.key] = row.value || ''
  })
  return settings
}

async function getRateHistory(): Promise<RepoHistoryRow[]> {
  const { data } = await supabase
    .from('repo_rate_history')
    .select(REPO_RATE_HISTORY_COLUMNS)
    .order('meeting_date', { ascending: false })
    .limit(30)
  return (data || []) as RepoHistoryRow[]
}

async function getRelatedMpcArticles() {
  const { data } = await supabase
    .from('updates')
    .select('id, title, slug, summary, published_at, category')
    .not('published_at', 'is', null)
    .lte('published_at', new Date().toISOString())
    .or('slug.ilike.%mpc%,slug.ilike.%repo-rate%,category.eq.RBI')
    .order('published_at', { ascending: false })
    .limit(3)

  return data || []
}

function getDaysUntil(isoDate: string): number {
  const target = new Date(`${isoDate}T10:00:00+05:30`).getTime()
  const now = Date.now()
  return Math.max(0, Math.ceil((target - now) / (1000 * 60 * 60 * 24)))
}

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getRateSettings()
  const rate = settings.current_repo_rate || '6.00%'
  const sdfRate = settings.sdf_rate || '5.75%'
  const msfRate = settings.msf_rate || '6.25%'

  const title = `RBI Repo Rate Today: ${rate} | Next MPC ${NEXT_MPC_SHORT_LABEL} — SDF, MSF, Bank Rate & EMI Impact`
  const description = `RBI repo rate today is ${rate} (effective ${EFFECTIVE_SHORT_LABEL}). SDF ${sdfRate}, MSF & Bank Rate ${msfRate}. Next MPC decision: ${NEXT_MPC_SHORT_LABEL}. Check EMI impact on home loans + full rate history. आज का रेपो रेट ${rate} है।`

  return {
    title: { absolute: title },
    description,
    keywords: [
      'current rbi repo rate',
      'rbi repo rate today',
      'rbi repo rate december 2026',
      'rbi repo rate 6.00 percent',
      'new repo rate effective date',
      'sdf and msf rate',
      'rbi bank rate december 2026',
      'next rbi mpc meeting february 2027',
      'repo rate impact on home loan emi',
      'repo rate kitna hai 2026',
      'kab se lagu hoga repo rate',
    ],
    alternates: { canonical: 'https://www.corplawupdates.in/rbi/repo-rate' },
    openGraph: {
      title,
      description,
      url: 'https://www.corplawupdates.in/rbi/repo-rate',
      type: 'article',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  }
}

export default async function RepoRatePage() {
  const [settings, history, relatedMpcArticles] = await Promise.all([
    getRateSettings(),
    getRateHistory(),
    getRelatedMpcArticles(),
  ])

  const repoRate = settings.current_repo_rate || '6.00%'
  const rawRateDate = settings.current_repo_rate_date || 'December 2026 (In Force)'
  const cleanRateDate = rawRateDate.replace(/\(.*?\)/g, '').replace(/62st/gi, '62nd').trim() || 'December 2026'
  const nextMpc = settings.next_mpc_date || 'February 3 to 5, 2027'
  const stance = settings.mpc_stance || 'Calibrated Tightening'
  const sdfRate = settings.sdf_rate || '5.75%'
  const msfRate = settings.msf_rate || '6.25%'
  const msmeStatutoryRate = `${(parseFloat(msfRate) * 3).toFixed(2)}%`
  const daysToNextMpc = getDaysUntil(NEXT_MPC_DECISION_DATE)

  const latestMeetingIso = history[0]?.meeting_date || '2026-12-04'
  const prevHistory = history[1]
  const prevRepoRate = prevHistory?.repo_rate || '5.50%'
  const prevSdfRate = prevHistory?.sdf_rate || '5.25%'
  const prevMsfRate = prevHistory?.msf_rate || '5.75%'
  const prevStance = prevHistory?.stance || 'Calibrated Tightening'

  // Single cleaned FAQ source (used for both FAQPage JSON-LD schema and visible FAQ section — zero duplicates)
  const faqs: Array<{ q: string; a: string; lang?: string }> = [
    {
      q: 'What is the current RBI repo rate in India (December 2026)?',
      a: `The current RBI policy repo rate in India is ${repoRate} effective ${EFFECTIVE_DATE_LABEL} (RBI Press Release ${LATEST_PR_NUMBER}). At its 64th meeting (2–4 December 2026), the Monetary Policy Committee chaired by Governor Shri Sanjay Malhotra hiked the repo rate by +50 bps from ${prevRepoRate} to ${repoRate} by a 5–1 majority vote, with SDF at ${sdfRate}, MSF and Bank Rate at ${msfRate}, and the Calibrated Tightening stance retained.`,
    },
    {
      q: 'From which date is the new 6.00% RBI repo rate effective?',
      a: `The ${repoRate} policy repo rate, ${sdfRate} SDF rate, and ${msfRate} MSF/Bank Rate took effect immediately on ${EFFECTIVE_DATE_LABEL} across all RBI liquidity operations under Press Release ${LATEST_PR_NUMBER}. Commercial banks update External Benchmark Lending Rates (EBLR/RLLR) from ${EFFECTIVE_DATE_LABEL} onwards according to each bank's benchmark cycle or the borrower's next scheduled reset date.`,
    },
    {
      q: 'Why did banks send SMS alerts about EBLR/RLLR loan interest rate revisions in December 2026?',
      a: `Under RBI External Benchmark Linked Lending Rate (EBLR) directions, commercial banks must transmit repo rate revisions into floating retail loan benchmarks. Following the +50 bps repo rate hike to ${repoRate} on ${EFFECTIVE_DATE_LABEL} (after October's 25 bps hike), major banks such as SBI, HDFC Bank, ICICI Bank, PNB, Bank of Baroda, and Axis Bank revise their EBLR/RLLR schedules upward and notify borrowers via SMS.`,
    },
    {
      q: 'What are the current SDF, MSF, Bank Rate, CRR, and SLR rates in India?',
      a: `As of ${EFFECTIVE_DATE_LABEL} (PR ${LATEST_PR_NUMBER}), India's policy interest rates and reserve ratios are: Policy Repo Rate ${repoRate}, Standing Deposit Facility (SDF) ${sdfRate}, Marginal Standing Facility (MSF) ${msfRate}, Bank Rate ${msfRate}, Fixed Reverse Repo Rate 3.35%, Cash Reserve Ratio (CRR) 4.50%, and Statutory Liquidity Ratio (SLR) 18.00%.`,
    },
    {
      q: 'When is the next RBI MPC meeting and when are December 2026 minutes released?',
      a: `The next RBI Monetary Policy Committee meeting (65th MPC) is scheduled for ${nextMpc}, with the policy decision announced on ${NEXT_MPC_DECISION_LABEL} at 10:00 AM IST. Detailed minutes of the 64th MPC meeting held in December 2026 are published on ${MINUTES_RELEASE_LABEL}.`,
    },
    {
      q: 'Will the RBI repo rate increase further or decrease in 2027?',
      a: `Near-term rate cuts are off the table because the MPC retained its '${stance}' stance on ${EFFECTIVE_DATE_LABEL} and noted that the quantum and duration of tightening depend on incoming data. With October 2026 CPI inflation at 6.1% and FY27 CPI projected at 5.3%, upcoming 65th MPC outcomes lean toward a pause at ${repoRate} or another hike rather than an early cut.`,
    },
    {
      q: 'How does the 6.00% repo rate affect floating home loan EMIs?',
      a: `Because floating home and MSME loans are linked to EBLR/RLLR, a +50 bps repo rate hike to ${repoRate} increases typical bank lending rates by up to 0.50% (putting most EBLR bands around 9.15%–10.10% p.a.). On a 20-year loan, a 50 bps increase adds roughly ₹32 per lakh in monthly EMI (around ₹1,600/month on a ₹50 lakh loan).`,
    },
    {
      q: 'RBI Repo Rate 2026: 6.00% रेपो रेट कब से लागू है और लोन EMI पर क्या असर पड़ेगा?',
      a: `RBI की 64वीं MPC बैठक (PR ${LATEST_PR_NUMBER}) में 4 दिसंबर 2026 को रेपो रेट 50 bps बढ़ाकर ${repoRate} कर दिया गया है, जबकि SDF ${sdfRate} और MSF/बैंक रेट ${msfRate} है। बैंकों के EBLR/RLLR आधारित होम लोन और MSME लोन पर यह बदलाव 4 दिसंबर 2026 के बाद अगली रीसेट तारीख से लागू होता है। 50 bps बढ़ोतरी से 20 साल के होम लोन पर प्रति ₹1 लाख लगभग ₹32/माह (₹50 लाख पर लगभग ₹1,600/माह) EMI बढ़ सकती है।`,
      lang: 'hi',
    },
    {
      q: 'वर्तमान में रेपो रेट कितना है?',
      a: `वर्तमान में RBI का पॉलिसी रेपो रेट ${repoRate} है, जो ${EFFECTIVE_DATE_LABEL} (4 दिसंबर 2026, PR ${LATEST_PR_NUMBER}) से लागू है। 64वीं MPC बैठक में इसे 50 bps बढ़ाया गया, और इसी के साथ SDF ${sdfRate} तथा MSF व बैंक रेट ${msfRate} पर हैं।`,
      lang: 'hi',
    },
    {
      q: 'अगली MPC बैठक कब है?',
      a: `RBI की अगली 65वीं MPC बैठक 3 से 5 फरवरी 2027 तक होगी और नीतिगत निर्णय ${NEXT_MPC_DECISION_LABEL} (5 फरवरी 2027) को सुबह 10:00 बजे घोषित किया जाएगा। इससे पहले 64वीं MPC बैठक के विस्तृत मिनट्स ${MINUTES_RELEASE_LABEL} (18 दिसंबर 2026) को जारी किए जाएंगे।`,
      lang: 'hi',
    },
    {
      q: 'रेपो रेट बढ़ने से होम लोन EMI पर क्या असर पड़ेगा?',
      a: `EBLR/RLLR से जुड़े फ्लोटिंग होम लोन पर ${repoRate} रेपो रेट (+50 bps बढ़ोतरी) से ब्याज दरें लगभग 0.50% तक बढ़ सकती हैं। उदाहरण के लिए, ₹50 लाख के 20-वर्षीय होम लोन पर प्रति ₹1 लाख लगभग ₹32/माह यानी कुल लगभग ₹1,600/माह EMI बढ़ सकती है (जैसे 8.65% से 9.15% होने पर ₹43,870 से बढ़कर ₹45,470 या 9.25% पर ₹45,793)।`,
      lang: 'hi',
    },
    {
      q: 'SDF और MSF रेट क्या है?',
      a: `वर्तमान में SDF (Standing Deposit Facility) रेट ${sdfRate} और MSF (Marginal Standing Facility) रेट ${msfRate} है (PR ${LATEST_PR_NUMBER}, ${EFFECTIVE_DATE_LABEL} से प्रभावी)। SDF वह फ्लोर दर है जिस पर बैंक बिना कोलैटरल के RBI के पास अतिरिक्त नकदी रखते हैं, जबकि MSF वह सीलिंग दर है जिस पर बैंक आपातकालीन ओवरनाइट उधारी लेते हैं — बैंक रेट भी ${msfRate} पर इसी के बराबर है।`,
      lang: 'hi',
    },
    {
      q: 'Bhartiya Reserve Bank ne October 2026 mein repo rate badhakar kitni kar di?',
      a: 'RBI ne October 2026 ki MPC mein repo rate 25 bps badhakar 5.50% kar di thi. Uske baad 4 December 2026 ko repo rate aur 50 bps badhkar 6.00% ho gaya hai, jo abhi current rate hai.',
      lang: 'hi',
    },
    {
      q: 'December 2026 mein RBI ne repo rate kitna kiya?',
      a: '4 December 2026 ko RBI ne repo rate 50 bps badhakar 6.00% kar diya. SDF 5.75% aur MSF/Bank Rate 6.25% hai. Agli MPC meeting 3–5 February 2027 ko hai.',
      lang: 'hi',
    },
    {
      q: 'What is the difference between Repo Rate, SDF Rate, and MSF Rate?',
      a: `The Policy Repo Rate (${repoRate}) is the benchmark rate at which RBI injects short-term liquidity to banks against government securities. The Standing Deposit Facility (SDF, ${sdfRate}) is the uncollateralized floor rate at which banks park surplus cash with RBI. The Marginal Standing Facility (MSF, ${msfRate}) is the penal ceiling rate for emergency overnight borrowing. Together, SDF and MSF form a 50 bps corridor around the ${repoRate} repo rate.`,
    },
    {
      q: 'What is the current Bank Rate in India, and how does it affect MSMEs?',
      a: `The RBI Bank Rate is ${msfRate} effective ${EFFECTIVE_DATE_LABEL} (aligned with MSF under PR ${LATEST_PR_NUMBER}). Under Section 16 of the MSMED Act, 2006, delayed payments to registered Micro and Small Enterprises attract mandatory compound interest with monthly rests at three times the Bank Rate, which equals ${msmeStatutoryRate} p.a.`,
    },
    {
      q: 'Is the RBI repo rate different across Indian cities, and why does it not change every month?',
      a: `No—the ${repoRate} Policy Repo Rate applies uniformly nationwide across every Indian state and city. Under Section 45ZB of the RBI Act, 1934, the MPC meets on a bi-monthly schedule (six times a year: Feb, Apr, Jun, Aug, Oct, Dec), so the ${repoRate} benchmark set at the 64th MPC on ${EFFECTIVE_DATE_LABEL} remains operative until the 65th MPC decision on ${NEXT_MPC_DECISION_LABEL}.`,
    },
    {
      q: 'What are the RBI GDP growth and CPI inflation projections for FY 2026-27?',
      a: `In its ${EFFECTIVE_DATE_LABEL} resolution (PR ${LATEST_PR_NUMBER}), the RBI MPC revised FY 2026-27 real GDP growth upward to 7.5% (Q2 actual: 7.9%, Q3: 7.5%, Q4: 7.1%; Q1 FY28: 7.2%, Q2 FY28: 7.3%) and projected headline CPI inflation at 5.3% (Q3: 6.3%, Q4: 6.1%; Q1 FY28: 5.8%, Q2 FY28: 5.3%).`,
    },
  ]

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  }

  const webpageSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: `Current RBI Repo Rate: ${repoRate} (${cleanRateDate})`,
    description: `RBI repo rate is ${repoRate} from 4 Dec 2026 (SDF ${sdfRate}, MSF ${msfRate}). Next MPC decision ${NEXT_MPC_DECISION_LABEL}.`,
    url: 'https://www.corplawupdates.in/rbi/repo-rate',
    inLanguage: 'en-IN',
    datePublished: '2025-02-07T10:00:00+05:30',
    dateModified: '2026-12-09T08:00:00+05:30',
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.corplawupdates.in' },
        { '@type': 'ListItem', position: 2, name: 'RBI', item: 'https://www.corplawupdates.in/category/rbi' },
        { '@type': 'ListItem', position: 3, name: 'Repo Rate', item: 'https://www.corplawupdates.in/rbi/repo-rate' },
      ],
    },
    publisher: {
      '@type': 'Organization',
      '@id': 'https://www.corplawupdates.in/#organization',
      name: 'CorpLawUpdates.in',
      url: 'https://www.corplawupdates.in',
      logo: { '@type': 'ImageObject', url: 'https://www.corplawupdates.in/icon.png' },
    },
  }

  const datasetSchema = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: 'Reserve Bank of India (RBI) Policy Repo Rate & Monetary Policy History',
    description: 'Official historical policy interest rates, meeting dates, stance, and macroeconomic forecasts published by the Reserve Bank of India Monetary Policy Committee.',
    url: 'https://www.corplawupdates.in/rbi/repo-rate',
    license: 'https://creativecommons.org/licenses/by/4.0/',
    isAccessibleForFree: true,
    creator: { '@type': 'Organization', name: 'Reserve Bank of India', url: 'https://www.rbi.org.in' },
    publisher: { '@type': 'Organization', '@id': 'https://www.corplawupdates.in/#organization', name: 'CorpLawUpdates.in', url: 'https://www.corplawupdates.in' },
    temporalCoverage: '2020/2026',
    variableMeasured: 'Policy Repo Rate, SDF Rate, MSF Rate, Bank Rate, CPI Inflation Projection, Real GDP Projection',
  }

  const bankEblrRows = [
    { bank: 'State Bank of India (SBI)', benchmark: 'EBLR', rate: '9.25% – 9.90%', spread: 'Repo + 3.25% onwards', updated: EFFECTIVE_DATE_LABEL },
    { bank: 'HDFC Bank', benchmark: 'Repo Benchmark Rate', rate: '9.30% – 10.00%', spread: 'Repo + 3.30% onwards', updated: EFFECTIVE_DATE_LABEL },
    { bank: 'ICICI Bank', benchmark: 'I-EBLR', rate: '9.35% – 10.05%', spread: 'Repo + 3.35% onwards', updated: EFFECTIVE_DATE_LABEL },
    { bank: 'Punjab National Bank (PNB)', benchmark: 'RLLR', rate: '9.20% – 9.85%', spread: 'Repo + 3.20% onwards', updated: EFFECTIVE_DATE_LABEL },
    { bank: 'Bank of Baroda (BoB)', benchmark: 'BRLLR', rate: '9.15% – 9.80%', spread: 'Repo + 3.15% onwards', updated: EFFECTIVE_DATE_LABEL },
    { bank: 'Axis Bank', benchmark: 'Repo Linked EBLR', rate: '9.40% – 10.10%', spread: 'Repo + 3.40% onwards', updated: EFFECTIVE_DATE_LABEL },
  ]

  const mpc2027Schedule = [
    { cycle: '65th MPC (Feb 2027)', window: '3–5 February 2027', decision: '5 February 2027', minutes: '19 February 2027 (Expected)', status: 'Confirmed' },
    { cycle: '66th MPC (Apr 2027)', window: 'April 2027 (Bi-monthly)', decision: 'Early April 2027', minutes: '14 days post-decision', status: 'Tentative (RBI 2027 calendar awaited)' },
    { cycle: '67th MPC (Jun 2027)', window: 'June 2027 (Bi-monthly)', decision: 'Early June 2027', minutes: '14 days post-decision', status: 'Tentative (RBI 2027 calendar awaited)' },
    { cycle: '68th MPC (Aug 2027)', window: 'August 2027 (Bi-monthly)', decision: 'Early August 2027', minutes: '14 days post-decision', status: 'Tentative (RBI 2027 calendar awaited)' },
    { cycle: '69th MPC (Oct 2027)', window: 'October 2027 (Bi-monthly)', decision: 'Early October 2027', minutes: '14 days post-decision', status: 'Tentative (RBI 2027 calendar awaited)' },
    { cycle: '70th MPC (Dec 2027)', window: 'December 2027 (Bi-monthly)', decision: 'Early December 2027', minutes: '14 days post-decision', status: 'Tentative (RBI 2027 calendar awaited)' },
  ]

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <JsonLd id="repo-rate-faq-schema" data={faqSchema} />
      <JsonLd id="repo-rate-webpage-schema" data={webpageSchema} />
      <JsonLd id="repo-rate-dataset-schema" data={datasetSchema} />

      {/* HERO SECTION */}
      <div className="bg-[#0B132B] py-12 px-4 text-center relative overflow-hidden border-b border-slate-800">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#D4AF37_1px,transparent_1px)] bg-size-[16px_16px]" aria-hidden="true" />

        <div className="max-w-4xl mx-auto relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-bold bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/35">
            <span className="size-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
            64th MPC Decision · Effective {EFFECTIVE_DATE_LABEL}
          </div>

          <h1 className="text-5xl md:text-7xl font-heading font-black text-white tracking-tight tabular-nums">
            {repoRate}
          </h1>

          <p className="text-[#D4AF37] font-heading font-bold text-xl md:text-2xl">
            Current RBI Repo Rate in India ({cleanRateDate})
          </p>

          <p className="text-slate-300 text-sm max-w-2xl mx-auto leading-relaxed">
            Hiked by <strong>+50 bps</strong> (5–1 vote) by the 6-member Monetary Policy Committee · Governor Shri Sanjay Malhotra · <strong>{stance}</strong>
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              <CheckCircle2 className="size-3.5 text-emerald-400" aria-hidden="true" />
              Effective: {EFFECTIVE_DATE_LABEL}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-white/10 text-white border border-white/15">
              <Clock className="size-3.5 text-[#D4AF37]" aria-hidden="true" />
              Next decision in {daysToNextMpc} days ({NEXT_MPC_DECISION_LABEL})
            </span>
            <a
              href={RBI_PR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 text-slate-100 border border-white/15 transition-colors"
            >
              <FileText className="size-3.5 text-[#D4AF37]" aria-hidden="true" />
              Official RBI PR {LATEST_PR_NUMBER}
              <ExternalLink className="size-3 text-slate-300" aria-hidden="true" />
            </a>
          </div>

          <p className="text-[11px] text-slate-400 pt-1">
            Last updated: 9 December 2026
          </p>

          {/* QUICK NAVIGATION */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            <a href="#what-changed" className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#D4AF37] hover:bg-amber-400 text-[#0B132B] transition-colors">
              What Changed
            </a>
            <a href="#rates-matrix" className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors">
              Policy Rates Table
            </a>
            <a href="#emi-calculator" className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors">
              EMI Calculator
            </a>
            <a href="#bank-rates" className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors">
              Bank EBLR Rates
            </a>
            <a href="#next-mpc" className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors">
              65th MPC &amp; 2027 Calendar
            </a>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
        {/* QUICK-ANSWER FACT STRIP (ABOVE THE FOLD) */}
        <section
          aria-label="Current RBI Policy Rates Quick Answer"
          className="rounded-2xl bg-[#0B132B] text-white border border-[#D4AF37]/40 px-5 py-4 shadow-xs space-y-1.5"
        >
          <p className="text-xs sm:text-sm font-semibold leading-relaxed text-slate-100 tabular-nums">
            <strong className="text-[#D4AF37]">Repo Rate: {repoRate}</strong>
            {' · '}Effective: {EFFECTIVE_SHORT_LABEL}
            {' · '}SDF: {sdfRate}
            {' · '}MSF/Bank Rate: {msfRate}
            {' · '}Reverse Repo: 3.35%
            {' · '}CRR: 4.50%
            {' · '}SLR: 18.00%
            {' · '}Last change: {EFFECTIVE_SHORT_LABEL} (+50 bps)
            {' · '}Next MPC: {NEXT_MPC_SHORT_LABEL}
          </p>
          <p className="text-[11px] text-slate-400">
            Last updated: 9 December 2026 · Source: RBI Press Release {LATEST_PR_NUMBER}
          </p>
        </section>

        {/* SELF-CONTAINED ANSWER-FIRST AI/GEO PASSAGE + HINDI SUMMARY */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-[#D4AF37]/50 dark:border-[#D4AF37]/35 shadow-xs p-6 sm:p-7 space-y-4">
          <div className="space-y-2">
            <h2 className="font-heading font-bold text-lg text-[#0B132B] dark:text-white">
              RBI Policy Rate Summary ({EFFECTIVE_DATE_LABEL})
            </h2>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed">
              The current RBI policy repo rate is <strong className="text-[#0B132B] dark:text-[#D4AF37] tabular-nums">{repoRate}</strong> effective <strong>{EFFECTIVE_DATE_LABEL}</strong> (RBI Press Release{' '}
              <a href={RBI_PR_URL} target="_blank" rel="noopener noreferrer" className="underline decoration-[#D4AF37] font-semibold">
                {LATEST_PR_NUMBER}
              </a>
              ). The 64th MPC hiked the repo rate by +50 bps, placing SDF at <strong className="tabular-nums">{sdfRate}</strong>, MSF and Bank Rate at <strong className="tabular-nums">{msfRate}</strong>, and retaining the <em>{stance}</em> stance. The next MPC decision is on <strong>{NEXT_MPC_DECISION_LABEL}</strong>.
            </p>
          </div>

          {/* Short Hindi summary block */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-4 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed space-y-1">
            <p className="font-bold text-[#0B132B] dark:text-[#D4AF37]">संक्षिप्त हिंदी सारांश (4 दिसंबर 2026):</p>
            <p>
              RBI की 64वीं MPC बैठक (PR {LATEST_PR_NUMBER}) के अनुसार नया रेपो रेट <strong>{repoRate}</strong> (+50 bps बढ़ोतरी), SDF <strong>{sdfRate}</strong> और MSF/बैंक रेट <strong>{msfRate}</strong> <strong>{EFFECTIVE_DATE_LABEL}</strong> से लागू है। होम लोन व MSME लोन ब्याज दरों में बदलाव बैंकों के अगले रीसेट चक्र से लागू होगा, और अगली MPC घोषणा <strong>5 फरवरी 2027</strong> को होगी।
            </p>
          </div>

          {/* Internal Links Strip (MPC Article + Glossary Terms) */}
          <div className="pt-1 flex flex-wrap items-center gap-2 text-xs">
            <Link
              href="/updates/rbi-mpc-repo-rate-6-percent-december-2026"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold bg-[#0B132B] text-[#D4AF37] hover:bg-slate-800 transition-colors"
            >
              Read Full Dec 2026 MPC Analysis <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
            <Link href="/glossary/repo-rate" className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#D4AF37] text-slate-700 dark:text-slate-300 font-medium">
              Glossary: Repo Rate
            </Link>
            <Link href="/glossary/msf" className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#D4AF37] text-slate-700 dark:text-slate-300 font-medium">
              MSF
            </Link>
            <Link href="/glossary/bank-rate" className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#D4AF37] text-slate-700 dark:text-slate-300 font-medium">
              Bank Rate
            </Link>
            <Link href="/glossary/crr" className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#D4AF37] text-slate-700 dark:text-slate-300 font-medium">
              CRR
            </Link>
            <Link href="/glossary/slr" className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#D4AF37] text-slate-700 dark:text-slate-300 font-medium">
              SLR
            </Link>
            <Link href="/glossary/reverse-repo-rate" className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#D4AF37] text-slate-700 dark:text-slate-300 font-medium">
              Reverse Repo
            </Link>
          </div>
        </section>

        {/* WHAT CHANGED BOX (63rd Oct 2026 -> 64th Dec 2026) */}
        <section id="what-changed" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-heading font-bold text-[#0B132B] dark:text-white">
                What Changed in the 64th MPC ({EFFECTIVE_DATE_LABEL})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Side-by-side comparison against the prior October 2026 (63rd MPC) resolution.
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Source: PR {LATEST_PR_NUMBER}
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs sm:text-sm">
              <thead className="bg-[#0B132B] text-white">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Indicator</th>
                  <th className="px-4 py-3 text-center font-semibold">Previous (Oct 2026)</th>
                  <th className="px-4 py-3 text-center font-semibold text-[#D4AF37]">Current (4 Dec 2026)</th>
                  <th className="px-4 py-3 text-center font-semibold">Net Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">Policy Repo Rate</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 tabular-nums">{prevRepoRate}</td>
                  <td className="px-4 py-3 text-center font-black text-[#0B132B] dark:text-[#D4AF37] tabular-nums">{repoRate}</td>
                  <td className="px-4 py-3 text-center font-bold text-rose-700 dark:text-rose-400 tabular-nums">+50 bps</td>
                </tr>
                <tr className="bg-slate-50/70 dark:bg-slate-800/40">
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">Standing Deposit Facility (SDF)</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 tabular-nums">{prevSdfRate}</td>
                  <td className="px-4 py-3 text-center font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">{sdfRate}</td>
                  <td className="px-4 py-3 text-center font-bold text-rose-700 dark:text-rose-400 tabular-nums">+50 bps</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">MSF &amp; Bank Rate</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 tabular-nums">{prevMsfRate}</td>
                  <td className="px-4 py-3 text-center font-bold text-purple-700 dark:text-purple-400 tabular-nums">{msfRate}</td>
                  <td className="px-4 py-3 text-center font-bold text-rose-700 dark:text-rose-400 tabular-nums">+50 bps</td>
                </tr>
                <tr className="bg-slate-50/70 dark:bg-slate-800/40">
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">Policy Stance</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400">{prevStance}</td>
                  <td className="px-4 py-3 text-center font-bold text-slate-900 dark:text-white">{stance}</td>
                  <td className="px-4 py-3 text-center text-slate-600 dark:text-slate-300 font-medium">Retained (5–1)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* SINGLE COMPLETE POLICY & RESERVE RATIOS MATRIX */}
        <section id="rates-matrix" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-heading font-bold text-[#0B132B] dark:text-white flex items-center gap-2">
                <Layers className="size-5 text-[#D4AF37]" aria-hidden="true" />
                Complete RBI Policy &amp; Reserve Ratios Matrix
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Operative benchmark rates under PR {LATEST_PR_NUMBER} ({EFFECTIVE_DATE_LABEL}).
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Updated: {EFFECTIVE_DATE_LABEL}
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs sm:text-sm">
              <thead className="bg-[#0B132B] text-white text-left">
                <tr>
                  <th className="px-4 py-3 font-bold">Rate / Reserve Ratio</th>
                  <th className="px-4 py-3 font-bold text-center">Current Rate</th>
                  <th className="px-4 py-3 font-bold text-center">Previous Rate</th>
                  <th className="px-4 py-3 font-bold">Operational Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                <tr className="bg-amber-50/40 dark:bg-amber-950/15">
                  <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                    <Link href="/glossary/repo-rate" className="hover:underline">Policy Repo Rate</Link>
                  </td>
                  <td className="px-4 py-3 text-center font-extrabold text-[#0B132B] dark:text-[#D4AF37] tabular-nums">{repoRate}</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 tabular-nums">{prevRepoRate}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">Primary LAF rate at which RBI lends short-term liquidity against G-Secs.</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">Standing Deposit Facility (SDF)</td>
                  <td className="px-4 py-3 text-center font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">{sdfRate}</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 tabular-nums">{prevSdfRate}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">Uncollateralized floor rate for absorbing surplus liquidity from banks.</td>
                </tr>
                <tr className="bg-slate-50/60 dark:bg-slate-800/35">
                  <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">
                    <Link href="/glossary/msf" className="hover:underline">Marginal Standing Facility (MSF)</Link>
                  </td>
                  <td className="px-4 py-3 text-center font-extrabold text-purple-700 dark:text-purple-400 tabular-nums">{msfRate}</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 tabular-nums">{prevMsfRate}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">Penal ceiling rate for emergency overnight borrowing by banks.</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">
                    <Link href="/glossary/bank-rate" className="hover:underline">Bank Rate</Link>
                  </td>
                  <td className="px-4 py-3 text-center font-extrabold text-purple-700 dark:text-purple-400 tabular-nums">{msfRate}</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 tabular-nums">{prevMsfRate}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    Statutory benchmark; MSMED Act Sec 16 interest = 3× Bank Rate ({msmeStatutoryRate} p.a.).
                  </td>
                </tr>
                <tr className="bg-slate-50/60 dark:bg-slate-800/35">
                  <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">
                    <Link href="/glossary/reverse-repo-rate" className="hover:underline">Fixed Reverse Repo Rate</Link>
                  </td>
                  <td className="px-4 py-3 text-center font-bold text-slate-700 dark:text-slate-300 tabular-nums">3.35%</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 tabular-nums">3.35%</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">Legacy LAF window (superseded by SDF as the operative floor).</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">
                    <Link href="/glossary/crr" className="hover:underline">Cash Reserve Ratio (CRR)</Link>
                  </td>
                  <td className="px-4 py-3 text-center font-bold text-slate-700 dark:text-slate-300 tabular-nums">4.50%</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 tabular-nums">4.50%</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">Mandatory cash balance banks maintain with RBI as % of NDTL (unchanged).</td>
                </tr>
                <tr className="bg-slate-50/60 dark:bg-slate-800/35">
                  <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">
                    <Link href="/glossary/slr" className="hover:underline">Statutory Liquidity Ratio (SLR)</Link>
                  </td>
                  <td className="px-4 py-3 text-center font-bold text-slate-700 dark:text-slate-300 tabular-nums">18.00%</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 tabular-nums">18.00%</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">Mandatory liquid reserve held in G-Secs, cash, and approved gold.</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2 bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-200/70 dark:border-slate-800">
            <Info className="size-4 text-[#D4AF37] shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              <strong>Why Rates Don&apos;t Change Every Month:</strong> Under Section 45ZB of the RBI Act, 1934, the MPC convenes bi-monthly. The rate of <strong className="tabular-nums">{repoRate}</strong> decided in the <strong>64th MPC (December 2026)</strong> continues as the official national benchmark until the <strong>65th MPC resolution on {NEXT_MPC_DECISION_LABEL}</strong>.
            </p>
          </div>
        </section>

        {/* EFFECTIVE DATE & IMPLEMENTATION TIMELINE */}
        <section id="effective-date" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-slate-800">
            <span className="p-2 rounded-xl bg-[#0B132B] text-[#D4AF37]">
              <Clock className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-xl font-heading font-bold text-[#0B132B] dark:text-white">
                When Is the New RBI Repo Rate Effective From?
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Operational dates for RBI market windows, bank EBLR resets, and the 65th MPC schedule.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">1. Announcement</span>
              <p className="font-heading font-black text-sm text-slate-900 dark:text-white">{EFFECTIVE_DATE_LABEL}</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                64th MPC resolution announced by Governor Shri Sanjay Malhotra via RBI Press Release {LATEST_PR_NUMBER}.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">2. RBI Operations</span>
              <p className="font-heading font-black text-sm text-emerald-800 dark:text-emerald-300">Immediate Effect (4 Dec 2026)</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Repo {repoRate}, SDF {sdfRate}, and MSF/Bank Rate {msfRate} apply immediately across all RBI liquidity windows.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50/40 dark:bg-blue-950/20 space-y-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700 dark:text-blue-400">3. Bank Loan Resets</span>
              <p className="font-heading font-black text-sm text-blue-800 dark:text-blue-300">4 December 2026 onwards</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Applies on each bank&apos;s updated EBLR/RLLR benchmark cycle or the borrower&apos;s scheduled reset date.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/40 dark:bg-amber-950/20 space-y-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">4. Next Policy Decision</span>
              <p className="font-heading font-black text-sm text-amber-800 dark:text-amber-300">{NEXT_MPC_DECISION_LABEL}</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                65th MPC meets {nextMpc}. Minutes of the December 2026 meeting are published on {MINUTES_RELEASE_LABEL}.
              </p>
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
            <h3 className="font-heading font-bold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="size-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
              Why Did Banks (SBI, PNB, HDFC, ICICI, BoB) Send SMS Alerts About December 2026 EBLR Resets?
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Under RBI directions on External Benchmark Linked Lending Rates (EBLR/RLLR), all floating-rate retail and MSME loans sanctioned after 1 October 2019 must track the policy repo rate. Following the 64th MPC&apos;s <strong>50 bps hike to {repoRate}</strong> on {EFFECTIVE_DATE_LABEL}, commercial banks update their external benchmark rates from December 2026 onwards and notify borrowers via SMS when the revised rate takes effect on their reset cycle.
            </p>
          </div>
        </section>

        {/* 64th MPC RESOLUTION & MACRO PROJECTIONS */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-[#0B132B] text-[#D4AF37]">
                <Landmark className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-xl font-heading font-bold text-[#0B132B] dark:text-white">
                  64th MPC Key Decisions &amp; FY27 Projections (December 2026)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  RBI Press Release {LATEST_PR_NUMBER} dated {EFFECTIVE_DATE_LABEL}
                </p>
              </div>
            </div>
            <a
              href={RBI_PR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors self-start sm:self-auto"
            >
              <FileText className="size-3.5 text-red-600 dark:text-red-400" aria-hidden="true" />
              Official RBI PR {LATEST_PR_NUMBER}
              <ExternalLink className="size-3 text-slate-400" aria-hidden="true" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-900 dark:text-blue-300 uppercase tracking-wider">Real GDP Growth (FY 2026-27)</span>
                <span className="text-lg font-heading font-black text-blue-800 dark:text-blue-200 tabular-nums">7.5% Projected</span>
              </div>
              <p className="text-xs text-blue-900/80 dark:text-blue-200/80 leading-relaxed">
                Quarterly path: <strong className="tabular-nums">Q2 (actual): 7.9%</strong> | <strong className="tabular-nums">Q3: 7.5%</strong> | <strong className="tabular-nums">Q4: 7.1%</strong> | <strong className="tabular-nums">Q1 FY28: 7.2%</strong> | <strong className="tabular-nums">Q2 FY28: 7.3%</strong>.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider">CPI Inflation (FY 2026-27)</span>
                <span className="text-lg font-heading font-black text-amber-800 dark:text-amber-200 tabular-nums">5.3% Projected</span>
              </div>
              <p className="text-xs text-amber-900/80 dark:text-amber-200/80 leading-relaxed">
                Quarterly path: <strong className="tabular-nums">Q3: 6.3%</strong> | <strong className="tabular-nums">Q4: 6.1%</strong> | <strong className="tabular-nums">Q1 FY28: 5.8%</strong> | <strong className="tabular-nums">Q2 FY28: 5.3%</strong> (Oct CPI: 6.1%, Core: 4.5%).
              </p>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/40 rounded-xl p-4 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 space-y-1.5 leading-relaxed">
            <p className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              MPC Vote &amp; Rationale (5–1 Majority):
            </p>
            <p>
              Five MPC members voted for the +50 bps hike to {repoRate} while Dr. Nagesh Kumar preferred +25 bps. Five members voted to retain <em>{stance}</em> while Prof. Ram Singh preferred a neutral stance, noting inflation breached the 6% upper tolerance band in October 2026 amid resilient 7.9% Q2 GDP growth.
            </p>
          </div>
        </section>

        {/* INTERACTIVE EMI IMPACT CALCULATOR */}
        <section id="emi-calculator">
          <RepoEmiCalculator />
        </section>

        {/* RATE-CHANGE ALERT SIGNUP */}
        <RepoRateAlertSignup />

        {/* BANK-WISE EBLR TABLE */}
        <section id="bank-rates" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-4">
          <div>
            <h2 className="text-xl font-heading font-bold text-[#0B132B] dark:text-white flex items-center gap-2">
              <Building2 className="size-5 text-[#D4AF37]" aria-hidden="true" />
              Bank-Wise Repo-Linked Lending Rates (EBLR &amp; RLLR)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Indicative floating home loan bands linked to the <span className="tabular-nums font-semibold">{repoRate}</span> Repo Rate (updated +50 bps for 4 Dec 2026).
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs sm:text-sm">
              <thead className="bg-[#0B132B] text-white text-left">
                <tr>
                  <th className="px-4 py-3 font-semibold">Bank</th>
                  <th className="px-4 py-3 font-semibold">Benchmark Name</th>
                  <th className="px-4 py-3 font-semibold text-center">Current Benchmark Rate</th>
                  <th className="px-4 py-3 font-semibold text-center">Spread over Repo</th>
                  <th className="px-4 py-3 font-semibold text-right">Last Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {bankEblrRows.map((row, idx) => (
                  <tr key={row.bank} className={idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50 dark:bg-slate-800/40'}>
                    <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">{row.bank}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{row.benchmark}</td>
                    <td className="px-4 py-3 text-center font-extrabold text-blue-700 dark:text-blue-400 tabular-nums">{row.rate}</td>
                    <td className="px-4 py-3 text-center text-slate-600 dark:text-slate-300 tabular-nums">{row.spread}</td>
                    <td className="px-4 py-3 text-right text-slate-500 dark:text-slate-400">{row.updated}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 65th MPC OUTLOOK & 2027 MPC CALENDAR */}
        <section id="next-mpc" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-[#0B132B] text-[#D4AF37]">
                <Calendar className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-xl font-heading font-bold text-[#0B132B] dark:text-white">
                  Next MPC Outlook (65th MPC) &amp; 2027 Calendar
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Next decision in <strong>{daysToNextMpc} days</strong> ({NEXT_MPC_DECISION_LABEL}, 10:00 AM IST)
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#0B132B] text-[#D4AF37] self-start sm:self-auto">
              65th MPC: {nextMpc}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-1.5">
              <p className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                65th MPC Policy Outlook
              </p>
              <p>
                With <em>{stance}</em> retained on {EFFECTIVE_DATE_LABEL}, the MPC stated that the quantum and duration of tightening remain data-dependent. Markets will watch Q3 CPI prints (projected at 6.3%) and the 18 December 2026 minutes for clues on a February 2027 pause versus another hike.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-1.5">
              <p className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                50 bps Borrower Transmission Window
              </p>
              <p>
                Commercial banks (SBI, HDFC, ICICI, PNB, BoB, Axis) transmit the 50 bps repo rate hike into EBLR/RLLR home, auto, and MSME loans on scheduled reset dates ahead of the February 2027 review.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs sm:text-sm">
              <thead className="bg-[#0B132B] text-white text-left">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">MPC Meeting</th>
                  <th className="px-4 py-2.5 font-semibold">Deliberation Window</th>
                  <th className="px-4 py-2.5 font-semibold">Decision Date</th>
                  <th className="px-4 py-2.5 font-semibold">Minutes Release</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {mpc2027Schedule.map((m, idx) => (
                  <tr key={m.cycle} className={idx === 0 ? 'bg-amber-50/50 dark:bg-amber-950/20 font-medium' : ''}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">{m.cycle}</td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{m.window}</td>
                    <td className="px-4 py-2.5 text-slate-800 dark:text-slate-200">{m.decision}</td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{m.minutes}</td>
                    <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400">{m.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* REPO RATE HISTORY LINE CHART */}
        <RepoRateHistoryChart history={history} />

        {/* REPO RATE HISTORY TABLE (LATEST 8 + EXPAND + CSV) */}
        <RepoRateHistorySection history={history} />

        {/* SHAREABLE RATE CARD */}
        <RepoShareCard
          repoRate={repoRate}
          sdfRate={sdfRate}
          msfRate={msfRate}
          stance={stance}
          effectiveDateLabel={EFFECTIVE_DATE_LABEL}
          nextMpcDate={NEXT_MPC_DECISION_LABEL}
        />

        {/* REVERSE REPO VS SDF EXPLAINER */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-[#0B132B] text-[#D4AF37]">
              <TrendingDown className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-xl font-heading font-bold text-[#0B132B] dark:text-white">
                Fixed Reverse Repo (3.35%) vs Standing Deposit Facility ({sdfRate})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Why SDF ({sdfRate}) is India&apos;s operative overnight absorption floor in 2026.
              </p>
            </div>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Introduced in April 2022, the Standing Deposit Facility (<strong>{sdfRate}</strong>, 25 bps below the {repoRate} repo rate) allows banks to park excess liquidity with the RBI without collateral, replacing the legacy Fixed Reverse Repo Rate (<strong>3.35%</strong>) as the effective LAF floor.
          </p>
        </section>

        <AdSlot variant="display" />

        {/* SINGLE CLEANED FAQ SECTION */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="text-2xl font-heading font-bold text-[#0B132B] dark:text-white flex items-center gap-2">
              <HelpCircle className="size-6 text-[#D4AF37]" aria-hidden="true" />
              Frequently Asked Questions (FAQ)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Verified answers on the {repoRate} repo rate, 64th MPC resolution (PR {LATEST_PR_NUMBER}), 65th MPC schedule, and loan/MSME impact.
            </p>
          </div>

          <div className="space-y-3">
            {faqs.map((faq) => (
              <div
                key={faq.q}
                lang={faq.lang}
                className="border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-slate-50/40 dark:bg-slate-800/25"
              >
                <p className="font-heading font-bold text-slate-900 dark:text-white text-sm mb-1.5">
                  Q: {faq.q}
                </p>
                <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">
                  A: {faq.a}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* RELATED MPC ARTICLES STRIP + COMPLIANCE TOOLS */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-[#0B132B] dark:text-white text-lg flex items-center gap-2">
              <BookOpen className="size-5 text-[#D4AF37]" aria-hidden="true" />
              Latest RBI &amp; MPC Analysis
            </h2>
            <Link href="/category/rbi" className="text-xs font-bold text-[#0B132B] dark:text-[#D4AF37] hover:underline">
              View All RBI Updates →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {relatedMpcArticles.map((art) => (
              <Link
                key={art.id}
                href={`/updates/${art.slug}`}
                className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 hover:border-[#D4AF37] transition-all flex flex-col justify-between space-y-2 group"
              >
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#0B132B] dark:text-[#D4AF37]">
                    {art.category || 'RBI'}
                  </span>
                  <p className="font-heading font-bold text-sm text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-[#D4AF37] mt-1 line-clamp-2">
                    {art.title}
                  </p>
                  {art.summary && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                      {art.summary}
                    </p>
                  )}
                </div>
                <span className="text-xs font-bold text-[#0B132B] dark:text-[#D4AF37] inline-flex items-center gap-1">
                  Read Analysis <ArrowRight className="size-3.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Link
              href="/documents/board-resolution-bank-loan"
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#D4AF37] flex items-center justify-between transition-colors"
            >
              <div>
                <p className="font-heading font-bold text-sm text-slate-900 dark:text-white">Board Resolution for Bank Loan</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Companies Act compliant borrowing draft</p>
              </div>
              <ArrowRight className="size-4 text-slate-400" aria-hidden="true" />
            </Link>
            <Link
              href="/tools/fee-calculator/msme"
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#D4AF37] flex items-center justify-between transition-colors"
            >
              <div>
                <p className="font-heading font-bold text-sm text-slate-900 dark:text-white">MSME Interest Calculator ({msmeStatutoryRate} p.a.)</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">3× Bank Rate ({msfRate}) under MSMED Act Sec 16</p>
              </div>
              <Calculator className="size-4 text-slate-400" aria-hidden="true" />
            </Link>
          </div>
        </section>

        {/* DISCLAIMER & OFFICIAL ATTRIBUTION */}
        <div className="text-center text-xs text-slate-500 dark:text-slate-400 space-y-1 pt-4 border-t border-slate-200 dark:border-slate-800">
          <p>
            Last updated: {EFFECTIVE_DATE_LABEL} · Official Source: Reserve Bank of India Press Release No. {LATEST_PR_NUMBER}
          </p>
          <p>
            Disclaimer: Content provided for informational and corporate compliance intelligence purposes. For official regulatory circulars, visit rbi.org.in.
          </p>
        </div>
      </div>
    </div>
  )
}
