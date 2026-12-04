import { Metadata } from 'next'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { REPO_RATE_HISTORY_COLUMNS } from '@/lib/supabase-queries'
import RepoEmiCalculator from '@/components/rbi/RepoEmiCalculator'
import JsonLd from '@/components/JsonLd'
import {
  Landmark,
  TrendingDown,
  Calendar,
  Building2,
  HelpCircle,
  FileText,
  ExternalLink,
  ShieldCheck,
  Bell,
  ArrowRight,
  Sparkles,
  PieChart,
  Percent,
  Layers,
  ChevronRight,
  CheckCircle2,
  Clock,
  Calculator,
  Info
} from 'lucide-react'

export const revalidate = 300 // 5 minutes fallback

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getRateSettings()
  const rate = settings.current_repo_rate || '6.00%'
  const rawDate = settings.current_repo_rate_date || 'December 2026 (In Force)'
  const cleanDate = rawDate.replace(/\(.*?\)/g, '').replace(/62st/gi, '62nd').trim() || 'December 2026'
  const nextMpc = settings.next_mpc_date || 'February 3 to 5, 2027'
  const sdfRate = settings.sdf_rate || '5.75%'
  const msfRate = settings.msf_rate || '6.25%'

  return {
    title: { absolute: `Current RBI Repo Rate: ${rate} (Dec 2026) | CorpLawUpdates.in` },
    description: `Current RBI repo rate (${rate}, +50 bps hike on 4 Dec 2026), SDF (${sdfRate}), MSF (${msfRate}), and Bank Rate (${msfRate}). Calculate loan EMI adjustments and track next MPC meeting (${nextMpc}).`,
    keywords: [
      'new repo rate effective date',
      'rbi repo rate effective date',
      'rbi repo rate implementation date',
      'from when it will be effective',
      'repo rate effective date',
      'repo rate changes in 2026',
      'repo rate 2026',
      'rbi monetary policy next date 2027',
      'repo rate change effective date',
      'rbi new repo rate effective date',
      'new repo rate of rbi effective date',
      'new repo rate applicable from which date',
      'new repo rate implementation date',
      'repo rate 6.00 effective date',
      'rbi repo rate 6 percent december 2026',
      'msf and sdf rate',
      'sdf and msf rate',
      'revised repo rate effective date',
      'when new repo rate will be applicable',
      'repo rate kitna hai 2026',
      'will repo rate increase in 2027',
      'repo rate change date december 2026',
      'sbi repo rate today',
      'what is the current repo rate of rbi in india',
      'current repo rate',
      'current rbi repo rate',
      'repo rate today',
      'rbi repo rate december 2026',
      'current repo rate december 2026',
      'december 2026 rbi repo rate',
      'december 2026 rbi repo rate hike 50 bps',
      'current repo rate of india',
      'rbi repo rate today',
      'rbi repo rate',
      'rbi current standing deposit facility rate december 2026 official sdf msf difference',
      'sdf loan interest rate',
      'repo rate impact on home loan emi',
      'bank rate india 2026',
      'kab se lagu hoga repo rate',
    ],
    alternates: { canonical: 'https://www.corplawupdates.in/rbi/repo-rate' },
    openGraph: {
      title: `Current RBI Repo Rate: ${rate} | CorpLawUpdates.in`,
      description: `Current RBI repo rate (${rate}), SDF (${sdfRate}), MSF (${msfRate}), and Bank Rate in 2026. Calculate loan EMI adjustments and track next MPC meeting dates (${nextMpc}).`,
      url: 'https://www.corplawupdates.in/rbi/repo-rate',
      type: 'article',
    },
    twitter: {
      card: 'summary_large_image',
      title: `Current RBI Repo Rate: ${rate} | CorpLawUpdates.in`,
      description: `Current RBI repo rate (${rate}), SDF (${sdfRate}), MSF (${msfRate}), and Bank Rate in 2026. Calculate loan EMI adjustments and track next MPC meeting dates (${nextMpc}).`,
    }
  }
}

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
  data?.forEach(row => {
    settings[row.key] = row.value || ''
  })
  return settings
}

async function getRateHistory() {
  const { data } = await supabase
    .from('repo_rate_history')
    .select(REPO_RATE_HISTORY_COLUMNS)
    .order('meeting_date', { ascending: false })
    .limit(20)
  return data || []
}

export default async function RepoRatePage() {
  const [settings, history] = await Promise.all([
    getRateSettings(),
    getRateHistory(),
  ])

  const repoRate = settings.current_repo_rate || '6.00%'
  const rawRateDate = settings.current_repo_rate_date || 'December 2026 (In Force)'
  const cleanRateDate = rawRateDate.replace(/\(.*?\)/g, '').replace(/62st/gi, '62nd').trim() || 'December 2026'
  const nextMpc = settings.next_mpc_date || 'February 3 to 5, 2027'
  const stance = settings.mpc_stance || 'Calibrated Tightening'
  const sdfRate = settings.sdf_rate || '5.75%'
  const msfRate = settings.msf_rate || '6.25%'

  // Schema.org FAQPage structured data for Google Rich Snippets & AI Overviews
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'From which date is the new RBI repo rate effective? (Effective Date & Implementation Schedule)',
        acceptedAnswer: {
          '@type': 'Answer',
          text: `The new policy repo rate of ${repoRate} stands adjusted with the 64th MPC resolution dated 4 December 2026 (Press Release 2026-2027/1638) for all RBI and interbank liquidity operations. For commercial bank retail borrowers (home loans, car loans, MSME credit) linked to External Benchmark Lending Rates (EBLR/RLLR), banks revise their benchmark lending rates following the announcement or on the borrower's next scheduled interest reset date.`
        }
      },
      {
        '@type': 'Question',
        name: `What is the current repo rate of RBI in India (${cleanRateDate})?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `The current RBI repo rate in India is ${repoRate} as of ${cleanRateDate}. This policy rate was hiked by 50 basis points (from 5.50% to 6.00%) with a Calibrated Tightening stance retained by the 6-member Monetary Policy Committee (MPC) chaired by Governor Shri Sanjay Malhotra in its 64th meeting (2–4 December 2026, 5-1 vote). Because the MPC reviews interest rates bi-monthly, ${repoRate} remains India's operative benchmark lending rate until the next MPC resolution on ${nextMpc}.`
        }
      },
      {
        '@type': 'Question',
        name: 'Why did banks (SBI, PNB, HDFC, Bank of Baroda) send SMS about EBLR/RLLR interest rate revisions?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: `Under RBI guidelines on External Benchmark Linked Lending Rates (EBLR), commercial banks are required to adjust floating loan interest rates in tandem with repo rate revisions. Following the 50 bps repo rate hike to ${repoRate} on 4 December 2026 (after the earlier 25 bps hike in October 2026), leading public and private banks update their EBLR/RLLR benchmarks and notify borrowers via SMS on their scheduled reset window.`
        }
      },
      {
        '@type': 'Question',
        name: 'What are the current SDF, MSF, Bank Rate, CRR, and SLR rates in India?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: `Following the December 2026 policy hike, India's key policy interest rates and reserve requirements are: Policy Repo Rate: ${repoRate}, Standing Deposit Facility (SDF): ${sdfRate}, Marginal Standing Facility (MSF): ${msfRate}, Bank Rate: ${msfRate}, Fixed Reverse Repo Rate: 3.35%, Cash Reserve Ratio (CRR): 4.50%, and Statutory Liquidity Ratio (SLR): 18.00%.`
        }
      },
      {
        '@type': 'Question',
        name: 'When is the next RBI MPC meeting in 2027?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: `The next RBI Monetary Policy Committee meeting is scheduled for ${nextMpc}. The 3-day policy deliberation concludes on 5 February 2027 at 10:00 AM IST with the Governor's policy resolution announcement, while the minutes of the December 2026 meeting are published on 18 December 2026.`
        }
      },
      {
        '@type': 'Question',
        name: 'Will the RBI repo rate increase further or decrease in 2027?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: `Near-term rate cuts are off the table because the MPC retained its 'Calibrated Tightening' stance and noted that the quantum and duration of the tightening cycle will depend on incoming data. With October 2026 CPI inflation hitting 6.1% and FY27 CPI projected at 5.3%, future decisions could involve another hike or a pause, not an early cut.`
        }
      },
      {
        '@type': 'Question',
        name: 'How does the current 6.00% repo rate affect floating home loan EMIs (SBI, HDFC, ICICI, PNB)?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: `All floating-rate retail home loans sanctioned by commercial banks are mandated by the RBI to be linked to External Benchmark Lending Rates (EBLR/RLLR). With the repo rate hiked by 50 bps to ${repoRate}, home loan interest rates move up accordingly across major lenders. A 50 bps hike adds approximately ₹32 per lakh in monthly EMI on a 20-year loan (approx. ₹960/month on a ₹30 lakh loan).`
        }
      },
      {
        '@type': 'Question',
        name: 'RBI Repo Rate 2026: Kab Se Lagu Hoga Aur Loan Par Kya Asar Padega? (यह कब से लागू होगा?)',
        acceptedAnswer: {
          '@type': 'Answer',
          text: `RBI का नया रेपो रेट 6.00% (50 bps बढ़ोतरी के बाद) 4 दिसंबर 2026 की MPC घोषणा के साथ लागू (Adjusted) हो चुका है। बैंकों के होम लोन और पर्सनल लोन (EBLR/RLLR) पर यह अगली रीसेट तारीख या बैंक के अपडेट चक्र के अनुसार लागू होता है। 50 बेसिस पॉइंट की बढ़ोतरी से 20 साल के होम लोन पर प्रति 1 लाख रुपये पर लगभग ₹32 प्रति माह की EMI बढ़ोतरी होगी (यानी ₹30 लाख के लोन पर लगभग ₹960/महीना अधिक EMI)।`
        }
      },
      {
        '@type': 'Question',
        name: 'What is the difference between Repo Rate, SDF Rate, and MSF Rate?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: `The Policy Repo Rate (${repoRate}) is the rate at which RBI lends short-term liquidity to commercial banks against government securities. The Standing Deposit Facility (SDF, ${sdfRate}) is the floor rate at which banks park excess liquidity with RBI without collateral. The Marginal Standing Facility (MSF, ${msfRate}) is the penal ceiling rate for emergency overnight borrowing. Together, SDF and MSF define the 50 bps policy corridor around the repo rate.`
        }
      },
      {
        '@type': 'Question',
        name: 'Is the current RBI repo rate different across Indian cities like Kolkata, Mumbai, or Delhi?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: `No. The RBI Policy Repo Rate is a national sovereign monetary benchmark determined by the Central Bank and applies uniformly across all states, union territories, and cities in India (including Kolkata, Mumbai, Delhi, Bengaluru, Chennai, and Hyderabad). Individual bank spreads may vary slightly based on credit score, but the base benchmark repo rate is identical nationwide.`
        }
      },
      {
        '@type': 'Question',
        name: 'What is the current Bank Rate in India, and how does it affect MSMEs?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: `The current Bank Rate is ${msfRate} (aligned with the Marginal Standing Facility rate). Under Section 16 of the MSMED Act, 2006, delayed payments to registered MSMEs attract mandatory compound monthly interest at three times the Bank Rate (${(parseFloat(msfRate) * 3).toFixed(2)}% p.a.).`
        }
      },
      {
        '@type': 'Question',
        name: 'What are the GDP growth and inflation projections by RBI for 2026-27?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'In its December 2026 resolution, the RBI MPC revised real GDP growth for FY 2026-27 upward to 7.5% (Q2 actual: 7.9%, Q3: 7.5%, Q4: 7.1%, Q1 FY28: 7.2%, Q2 FY28: 7.3%) and headline CPI inflation to 5.3% (Q3: 6.3%, Q4: 6.1%, Q1 FY28: 5.8%, Q2 FY28: 5.3%).'
        }
      }
    ]
  }

  // WebPage Schema with dateModified for Freshness Signaling
  const webpageSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: `Current RBI Repo Rate: ${repoRate} (Active Benchmark)`,
    description: `Current RBI repo rate is ${repoRate}. Complete policy corridor, meeting schedule, and loan EMI analysis.`,
    url: 'https://www.corplawupdates.in/rbi/repo-rate',
    inLanguage: 'en-IN',
    datePublished: '2025-02-07T10:00:00+05:30',
    dateModified: new Date().toISOString(),
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: 'https://www.corplawupdates.in'
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'RBI Updates',
          item: 'https://www.corplawupdates.in/category/rbi'
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'Repo Rate Tracker',
          item: 'https://www.corplawupdates.in/rbi/repo-rate'
        }
      ]
    },
    publisher: {
      '@type': 'Organization',
      '@id': 'https://www.corplawupdates.in/#organization',
      name: 'CorpLawUpdates.in',
      url: 'https://www.corplawupdates.in',
      logo: {
        '@type': 'ImageObject',
        url: 'https://www.corplawupdates.in/icon.png'
      }
    }
  }

  // Dataset / Financial Indicator Schema
  const datasetSchema = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: 'Reserve Bank of India (RBI) Policy Repo Rate & Monetary Policy History',
    description: 'Official historical policy interest rates, meeting dates, stance, and macroeconomic forecasts published by the Reserve Bank of India Monetary Policy Committee.',
    url: 'https://www.corplawupdates.in/rbi/repo-rate',
    license: 'https://creativecommons.org/licenses/by/4.0/',
    isAccessibleForFree: true,
    creator: {
      '@type': 'Organization',
      name: 'Reserve Bank of India',
      url: 'https://www.rbi.org.in'
    },
    publisher: {
      '@type': 'Organization',
      '@id': 'https://www.corplawupdates.in/#organization',
      name: 'CorpLawUpdates.in',
      url: 'https://www.corplawupdates.in'
    },
    temporalCoverage: '2020/2026',
    variableMeasured: 'Policy Repo Rate, SDF Rate, MSF Rate, CPI Inflation Projection, Real GDP Projection'
  }

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Schema.org Structured Data Injection */}
      <JsonLd id="repo-rate-faq-schema" data={faqSchema} />
      <JsonLd id="repo-rate-webpage-schema" data={webpageSchema} />
      <JsonLd id="repo-rate-dataset-schema" data={datasetSchema} />

      {/* HERO SECTION */}
      <div className="bg-navy py-12 px-4 text-center relative overflow-hidden border-b border-navy-700">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#f59e0b_1px,transparent_1px)] bg-size-[16px_16px]" aria-hidden="true" />
        
        <div className="max-w-4xl mx-auto relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 mb-1">
            <span className="size-2 rounded-full bg-emerald-400 animate-ping" aria-hidden="true" />
            Official Benchmark Policy Rate · In Force {cleanRateDate}
          </div>

          <h1 className="text-5xl md:text-7xl font-heading font-black text-white tracking-tight tabular-nums">
            {repoRate}
          </h1>

          <p className="text-amber-400 font-heading font-bold text-xl md:text-2xl">
            Current RBI Repo Rate in India ({cleanRateDate})
          </p>

          <p className="text-slate-300 text-sm max-w-2xl mx-auto leading-relaxed">
            Hiked (+50 bps) by the 6-member Monetary Policy Committee (MPC, 5-1 vote) · Chaired by Governor Shri Sanjay Malhotra · <strong>{stance} Stance</strong>
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 backdrop-blur-xs">
              <CheckCircle2 className="size-3.5 text-emerald-400" aria-hidden="true" />
              Effective Date: 4 December 2026 (PR 2026-2027/1638)
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-white/10 text-slate-200 border border-white/10 backdrop-blur-xs">
              <Building2 className="size-3.5 text-blue-400" aria-hidden="true" />
              Bank Loan Resets: Next EBLR/RLLR Cycle
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-white/10 text-slate-200 border border-white/10 backdrop-blur-xs">
              <Clock className="size-3.5 text-amber-400" aria-hidden="true" />
              Next MPC Decision: {nextMpc}
            </span>
          </div>

          {/* QUICK JUMP CLICK MAGNET BUTTONS */}
          <div className="pt-3 flex flex-wrap items-center justify-center gap-2">
            <a
              href="#effective-date"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold bg-linear-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 shadow-md transition-all scale-100 hover:scale-[1.02] active:scale-[0.98]"
            >
              <Clock className="size-3.5 sm:size-4 text-slate-950" aria-hidden="true" />
              <span>Effective Date &amp; Schedule</span>
            </a>
            <a
              href="#emi-calculator"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/15 backdrop-blur-xs transition-colors"
            >
              <Calculator className="size-3.5 sm:size-4 text-amber-400" aria-hidden="true" />
              <span>Calculate Home Loan EMI</span>
            </a>
            <a
              href="#rates-matrix"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium bg-white/10 hover:bg-white/20 text-white border border-white/15 backdrop-blur-xs transition-colors"
            >
              <Layers className="size-3.5 sm:size-4 text-amber-400" aria-hidden="true" />
              <span>SDF, MSF & CRR Rates</span>
            </a>
            <a
              href="#bank-rates"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium bg-white/10 hover:bg-white/20 text-white border border-white/15 backdrop-blur-xs transition-colors"
            >
              <Building2 className="size-3.5 sm:size-4 text-emerald-400" aria-hidden="true" />
              <span>Bank Lending Rates</span>
            </a>
            <a
              href="#next-mpc"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium bg-white/10 hover:bg-white/20 text-white border border-white/15 backdrop-blur-xs transition-colors"
            >
              <Calendar className="size-3.5 sm:size-4 text-blue-400" aria-hidden="true" />
              <span>Next MPC Timeline</span>
            </a>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-10 space-y-10">

        {/* FEATURED SNIPPET / POSITION 0 ANSWER-FIRST QUICK FACTS BOX */}
        <div className="bg-linear-to-br from-amber-500/10 via-blue-500/5 to-indigo-500/10 dark:from-amber-950/40 dark:via-blue-950/20 dark:to-indigo-950/40 border border-amber-300/80 dark:border-amber-700/60 rounded-2xl p-6 sm:p-7 shadow-xs space-y-4">
          
          {/* EXACT-MATCH ANSWER-FIRST BLOCK FOR GOOGLE FEATURED SNIPPET & AI OVERVIEWS */}
          <div className="bg-white/95 dark:bg-slate-900/95 p-4 sm:p-5 rounded-xl border border-amber-300 dark:border-amber-700/60 shadow-2xs space-y-2">
            <h2 className="font-heading font-extrabold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <span className="size-2 rounded-full bg-blue-600 dark:bg-blue-400" aria-hidden="true" />
              What is the Current Repo Rate &amp; Effective Date of RBI in India? ({cleanRateDate})
            </h2>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed">
              The current RBI repo rate in India is <strong className="text-blue-700 dark:text-blue-400 font-extrabold text-lg tabular-nums">{repoRate}</strong>, adjusted with the <strong className="text-emerald-700 dark:text-emerald-400 font-bold">64th MPC resolution dated 4 December 2026</strong> (Press Release 2026-2027/1638) for all central bank and interbank liquidity operations. For commercial bank retail loans (home, personal, car, and MSME credit) linked to External Benchmark Lending Rates (EBLR/RLLR), bank loan rate resets take effect on the lender&apos;s updated benchmark cycle or the borrower&apos;s scheduled monthly/quarterly reset date. At its 64th meeting (2–4 December 2026), the Monetary Policy Committee (MPC) chaired by Governor Shri Sanjay Malhotra voted 5–1 to increase the policy repo rate by 50 bps from 5.50% to 6.00%. Consequently, the Standing Deposit Facility (SDF) rate stands adjusted to <strong className="tabular-nums">{sdfRate}</strong>, the Marginal Standing Facility (MSF) and Bank Rate to <strong className="tabular-nums">{msfRate}</strong>, and Fixed Reverse Repo is 3.35%. The MPC retained its <em>{stance}</em> stance, signaling that near-term rate cuts remain off the table. This benchmark rate remains operative until the 65th MPC resolution on <strong>{nextMpc}</strong>.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-amber-200/80 dark:border-amber-800/40">
            <div className="flex items-center gap-2.5">
              <span className="p-1.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                <Sparkles className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-base sm:text-lg font-heading font-bold text-slate-900 dark:text-white">
                  Current RBI Policy Rates & Key Financial Indicators at a Glance
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Operative monetary policy rates under the Reserve Bank of India Act & Banking Regulation Act
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 shrink-0 self-start sm:self-auto">
              <span className="size-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
              Active & Verified
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs sm:text-sm">
            <div className="bg-white/90 dark:bg-slate-900/90 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-0.5">
              <p className="text-slate-500 dark:text-slate-400 text-[11px] font-semibold">Policy Repo Rate</p>
              <p className="text-xl font-heading font-black text-blue-700 dark:text-blue-400 tabular-nums">{repoRate}</p>
              <p className="text-[10px] text-slate-400">Hiked by +25 bps</p>
            </div>
            <div className="bg-white/90 dark:bg-slate-900/90 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-0.5">
              <p className="text-slate-500 dark:text-slate-400 text-[11px] font-semibold">Standing Deposit (SDF)</p>
              <p className="text-xl font-heading font-black text-emerald-700 dark:text-emerald-400 tabular-nums">{sdfRate}</p>
              <p className="text-[10px] text-slate-400">Operative absorption floor</p>
            </div>
            <div className="bg-white/90 dark:bg-slate-900/90 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-0.5">
              <p className="text-slate-500 dark:text-slate-400 text-[11px] font-semibold">MSF / Bank Rate</p>
              <p className="text-xl font-heading font-black text-purple-700 dark:text-purple-400 tabular-nums">{msfRate}</p>
              <p className="text-[10px] text-slate-400">Penal borrowing ceiling</p>
            </div>
            <div className="bg-white/90 dark:bg-slate-900/90 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-0.5">
              <p className="text-slate-500 dark:text-slate-400 text-[11px] font-semibold">Fixed Reverse Repo</p>
              <p className="text-xl font-heading font-black text-slate-800 dark:text-slate-200 tabular-nums">3.35%</p>
              <p className="text-[10px] text-slate-400">Legacy LAF facility</p>
            </div>
            <div className="bg-white/90 dark:bg-slate-900/90 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-0.5">
              <p className="text-slate-500 dark:text-slate-400 text-[11px] font-semibold">Cash Reserve (CRR)</p>
              <p className="text-xl font-heading font-black text-slate-800 dark:text-slate-200 tabular-nums">4.50%</p>
              <p className="text-[10px] text-slate-400">Mandatory bank reserve</p>
            </div>
            <div className="bg-white/90 dark:bg-slate-900/90 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-0.5">
              <p className="text-slate-500 dark:text-slate-400 text-[11px] font-semibold">Statutory Liquidity (SLR)</p>
              <p className="text-xl font-heading font-black text-slate-800 dark:text-slate-200 tabular-nums">18.00%</p>
              <p className="text-[10px] text-slate-400">G-Sec & gold reserves</p>
            </div>
            <div className="bg-white/90 dark:bg-slate-900/90 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 col-span-2 sm:col-span-1 lg:col-span-2 space-y-0.5">
              <p className="text-slate-500 dark:text-slate-400 text-[11px] font-semibold">Next Scheduled MPC Meeting</p>
              <p className="text-base sm:text-lg font-heading font-bold text-amber-700 dark:text-amber-400">{nextMpc}</p>
              <p className="text-[10px] text-slate-400">64th MPC meeting & policy announcement</p>
            </div>
          </div>

          <div className="pt-2 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2 bg-white/50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-200/50 dark:border-slate-800/50">
            <Info className="size-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              <strong>Why Rates Don&apos;t Change Every Month:</strong> Under Section 45ZB of the RBI Act, the Monetary Policy Committee convenes bi-monthly (every 2 months). The rate of <strong className="tabular-nums">{repoRate}</strong> decided in the 63rd MPC continues as the official national benchmark until the 64th MPC resolution in December 2026.
            </p>
          </div>
        </div>

        {/* EFFECTIVE DATE & IMPLEMENTATION TIMELINE SECTION (Directly targets "new repo rate effective date" & "rbi repo rate implementation date") */}
        <section id="effective-date" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                <Clock className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-xl font-heading font-bold text-slate-900 dark:text-white">
                  When Is the New RBI Repo Rate Effective From? (Effective Date &amp; Implementation Dates)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Official operational timelines for RBI market operations, commercial bank EBLR loan resets, and next MPC meeting.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 shrink-0 self-start sm:self-auto">
              <span className="size-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
              In Force Immediately
            </span>
          </div>

          {/* 4 TIMELINE CARDS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-extrabold uppercase bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                1. Announcement
              </span>
              <p className="font-heading font-black text-sm text-slate-900 dark:text-white">7 October 2026</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                63rd MPC meeting resolution announced by Governor Shri Sanjay Malhotra via RBI Press Release 2026-2027/1264.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-extrabold uppercase bg-emerald-200 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200">
                2. RBI Operations
              </span>
              <p className="font-heading font-black text-sm text-emerald-800 dark:text-emerald-300">Immediate Effect (4 Dec 2026)</p>
              <p className="text-xs text-emerald-900/80 dark:text-emerald-300/80 leading-relaxed">
                Operative repo rate (6.00%), SDF floor (5.75%), MSF ceiling (6.25%), and Bank Rate (6.25%) stand adjusted with the 64th MPC resolution.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50/50 dark:bg-blue-950/20 space-y-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-extrabold uppercase bg-blue-200 dark:bg-blue-900/60 text-blue-900 dark:text-blue-200">
                3. Bank Loan Resets
              </span>
              <p className="font-heading font-black text-sm text-blue-800 dark:text-blue-300">Next EBLR/RLLR Reset Cycle</p>
              <p className="text-xs text-blue-900/80 dark:text-blue-300/80 leading-relaxed">
                Commercial banks (SBI, PNB, HDFC, ICICI, BoB) adjust external benchmark lending rates (EBLR/RLLR) upward by 50 bps on scheduled reset cycles.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/50 dark:bg-amber-950/20 space-y-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-extrabold uppercase bg-amber-200 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200">
                4. Next Policy Decision
              </span>
              <p className="font-heading font-black text-sm text-amber-800 dark:text-amber-300">4 December 2026 (10 AM)</p>
              <p className="text-xs text-amber-900/80 dark:text-amber-300/80 leading-relaxed">
                64th MPC meeting convenes 2 to 4 December 2026. Minutes of the October meeting released on 21 October 2026.
              </p>
            </div>
          </div>

          {/* BANK SMS NOTIFICATION & RESET DATE EXPLAINER */}
          <div className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2.5">
            <div className="flex items-center gap-2">
              <Building2 className="size-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
              <h3 className="font-heading font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                Why Did Banks (SBI, PNB, HDFC, Bank of Baroda) Send SMS Alerting Interest Rate Changes From 08/10/2026?
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              If you received an SMS from your bank (such as <em>&quot;Dear Customer, interest rate on your loan account is revised w.e.f. 08/10/2026...&quot;</em>), this is the direct result of the RBI&apos;s 25 bps rate hike. Under RBI regulations, all floating-rate retail loans (home loans, loan against property, personal loans, and MSME credit) sanctioned after 1 October 2019 are linked to External Benchmark Lending Rates (EBLR or RLLR).
            </p>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              When the RBI changes the repo rate, banks are required to pass the revision into their benchmark without delay. Leading banks updated their benchmark effective <strong>8 October 2026</strong>. For existing borrowers, the actual adjustment in monthly EMI or repayment tenure reflects on the customer&apos;s next scheduled reset date (monthly or quarterly cycle).
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3 text-xs">
              <a href="#emi-calculator" className="font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1">
                Calculate your exact revised EMI →
              </a>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <a href="#bank-rates" className="font-bold text-slate-700 dark:text-slate-300 hover:underline">
                View bank-by-bank EBLR spreads →
              </a>
            </div>
          </div>
        </section>

        {/* 4 KEY RATE BADGES */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Policy Repo Rate', value: repoRate, desc: 'Hiked by +25 bps', color: 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800/40 text-blue-800 dark:text-blue-300', badge: 'Key Benchmark' },
            { label: 'Standing Deposit (SDF)', value: sdfRate, desc: 'Absorption floor rate', color: 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300', badge: 'Floor Rate' },
            { label: 'MSF / Bank Rate', value: msfRate, desc: 'Emergency ceiling rate', color: 'bg-purple-50 dark:bg-purple-950/30 border-purple-200 dark:border-purple-800/40 text-purple-800 dark:text-purple-300', badge: 'Ceiling Rate' },
            { label: 'Policy Stance', value: stance, desc: 'Growth-inflation calibrated', color: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/40 text-amber-800 dark:text-amber-300', badge: 'Stance Shift' },
          ].map(stat => (
            <div key={stat.label} className={`rounded-2xl border p-5 text-center shadow-xs relative flex flex-col justify-between ${stat.color}`}>
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/80 border border-current/10">
                  {stat.badge}
                </span>
                <div className="text-3xl font-heading font-black mt-2 tabular-nums">{stat.value}</div>
              </div>
              <div>
                <p className="text-xs font-bold mt-2">{stat.label}</p>
                <p className="text-[11px] opacity-75 mt-0.5">{stat.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* 64th MPC MEETING SUMMARY & OFFICIAL RATIONALE BANNER */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300">
                  <Landmark className="size-5" aria-hidden="true" />
                </span>
                <h2 className="text-xl font-heading font-bold text-slate-900 dark:text-white">
                  64th MPC Meeting Key Decisions &amp; Official Resolution (December 2026)
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Resolution of the Monetary Policy Committee published via RBI Press Release No. 2026-2027/1638 on December 4, 2026.
              </p>
            </div>
            <a
              href="https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors shrink-0 self-start sm:self-auto"
            >
              <FileText className="size-3.5 text-red-600 dark:text-red-400" aria-hidden="true" />
              <span>Official RBI PR 1638</span>
              <ExternalLink className="size-3 text-slate-400" aria-hidden="true" />
            </a>
          </div>

          {/* KEY PROJECTIONS GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-900 dark:text-blue-300 uppercase tracking-wider">Real GDP Growth (2026-27)</span>
                <span className="text-lg font-heading font-black text-blue-800 dark:text-blue-200 tabular-nums">7.5% Projected</span>
              </div>
              <p className="text-xs text-blue-900/80 dark:text-blue-200/80 leading-relaxed">
                Projected quarterly trajectory: <strong className="tabular-nums">Q2 (actual): 7.9%</strong> | <strong className="tabular-nums">Q3: 7.5%</strong> | <strong className="tabular-nums">Q4: 7.1%</strong>. Projected at <strong className="tabular-nums">7.2%</strong> (Q1) and <strong className="tabular-nums">7.3%</strong> (Q2) for FY 2027-28.
              </p>
              <p className="text-[11px] text-blue-700 dark:text-blue-300">
                Upgraded from 7.1% on resilient private consumption, fixed investment, and a sharp rebound in merchandise exports.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider">CPI Inflation (2026-27)</span>
                <span className="text-lg font-heading font-black text-amber-800 dark:text-amber-200 tabular-nums">5.3% Projected</span>
              </div>
              <p className="text-xs text-amber-900/80 dark:text-amber-200/80 leading-relaxed">
                Projected quarterly trajectory: <strong className="tabular-nums">Q3: 6.3%</strong> | <strong className="tabular-nums">Q4: 6.1%</strong>. Projected at <strong className="tabular-nums">5.8%</strong> (Q1) and <strong className="tabular-nums">5.3%</strong> (Q2) for FY 2027-28.
              </p>
              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                October 2026 headline CPI hit 6.1% (above the 6% upper tolerance band for the first time in two years) with core inflation at 4.5%.
              </p>
            </div>
          </div>

          {/* RATIONALE TEXT */}
          <div className="bg-slate-50 dark:bg-slate-800/40 rounded-xl p-4 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 space-y-2 leading-relaxed">
            <p className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Why the MPC Hiked Rates by 50 bps and Retained Calibrated Tightening:
            </p>
            <p>
              1. <strong>Inflation Above 6% Tolerance Band:</strong> October 2026 CPI jumped to 6.1% from 5.5% in September, with over half the CPI basket above 4% and one-third above 6%. Headline inflation is projected to stay near or above 6% over the next three quarters.
            </p>
            <p>
              2. <strong>Decisive Action Amid Strong Growth:</strong> With Q2 FY27 real GDP growing 7.9%, the MPC judged that strong domestic demand gives room to act decisively to anchor inflation expectations.
            </p>
            <p>
              3. <strong>Voting Breakdown (5–1):</strong> Five members voted for the 50 bps hike to 6.00%, while Dr. Nagesh Kumar preferred a smaller 25 bps increase. On the stance, five members voted to retain calibrated tightening, while Prof. Ram Singh preferred a neutral stance.
            </p>
          </div>
        </div>

        {/* NEXT RBI MPC MEETING SCHEDULE & OUTLOOK */}
        <section id="next-mpc" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300">
                <Calendar className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-xl font-heading font-bold text-slate-900 dark:text-white">
                  Next RBI MPC Meeting Schedule &amp; Policy Outlook (December 2026)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  64th Monetary Policy Committee Deliberation Timeline and Rate Decision Window
                </p>
              </div>
            </div>
            <span className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800 shrink-0 self-start sm:self-auto">
              Scheduled: {nextMpc}
            </span>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            The Reserve Bank of India convenes the Monetary Policy Committee bi-monthly. In between scheduled policy meetings, the benchmark repo rate remains unchanged at <strong className="tabular-nums font-bold text-blue-700 dark:text-blue-400">{repoRate}</strong> unless unforeseen macroeconomic shocks necessitate an unscheduled off-cycle intervention. Here is the scheduled timeline and policy dynamics for the upcoming 64th MPC meeting:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
            <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                <Clock className="size-4 text-amber-500" aria-hidden="true" />
                Meeting Roadmap
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <strong>December 2, 2026:</strong> Day 1 internal deliberations on domestic liquidity and credit flow.<br />
                <strong>December 3, 2026:</strong> Day 2 review of global headwinds, crude benchmarks &amp; CPI print.<br />
                <strong>December 4, 2026 (10:00 AM IST):</strong> Governor&apos;s live policy resolution &amp; press address.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                <PieChart className="size-4 text-blue-500" aria-hidden="true" />
                Key Deciding Factors
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                The MPC will assess festival demand trends, post-monsoon kharif harvest arrivals, transmission of the 25 bps rate hike across commercial bank lending books, and global rate actions by major central banks.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                <Building2 className="size-4 text-emerald-500" aria-hidden="true" />
                Borrower Impact Window
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Following the December hike, commercial banks (SBI, HDFC, ICICI, PNB) adjust their external benchmark lending rates (EBLR/RLLR) for home and business loans upward by 50 bps within their scheduled reset windows.
              </p>
            </div>
          </div>
        </section>

        {/* INTERACTIVE EMI CALCULATOR COMPONENT */}
        <section id="emi-calculator">
          <RepoEmiCalculator />
        </section>

        {/* COMPLETE RBI BENCHMARK POLICY RATES TABLE */}
        <section id="rates-matrix" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-heading font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="size-5 text-amber-500" aria-hidden="true" />
                Complete RBI Policy & Reserve Ratios Matrix (2026)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                All benchmark interest rates and statutory reserve requirements determined under the RBI Act and BR Act.
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">Updated: {cleanRateDate}</span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs sm:text-sm">
              <thead className="bg-navy text-white text-left">
                <tr>
                  <th className="px-4 py-3 font-bold text-white">Rate / Reserve Ratio</th>
                  <th className="px-4 py-3 font-bold text-center text-white">Current Rate</th>
                  <th className="px-4 py-3 font-bold text-center text-white">Previous Rate</th>
                  <th className="px-4 py-3 font-bold text-white">Purpose / Operational Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                <tr className="bg-amber-50/50 dark:bg-amber-950/20 hover:bg-amber-50 dark:hover:bg-amber-950/30">
                  <td className="px-4 py-3 font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-amber-500" aria-hidden="true" />
                    Policy Repo Rate
                  </td>
                  <td className="px-4 py-3 text-center font-extrabold text-blue-700 dark:text-blue-400 tabular-nums">{repoRate}</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 tabular-nums">5.50%</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">Rate at which RBI injects liquidity to commercial banks against securities.</td>
                </tr>
                <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">Standing Deposit Facility (SDF)</td>
                  <td className="px-4 py-3 text-center font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">{sdfRate}</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 tabular-nums">5.25%</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">Floor rate for absorbing uncollateralised surplus liquidity from banks.</td>
                </tr>
                <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">Marginal Standing Facility (MSF)</td>
                  <td className="px-4 py-3 text-center font-extrabold text-purple-700 dark:text-purple-400 tabular-nums">{msfRate}</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 tabular-nums">5.75%</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">Penal ceiling rate for emergency overnight borrowing by banks.</td>
                </tr>
                <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">Bank Rate</td>
                  <td className="px-4 py-3 text-center font-extrabold text-purple-700 dark:text-purple-400 tabular-nums">{msfRate}</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 tabular-nums">5.75%</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">Standard rate for long-term lending & statutory penalty calculations.</td>
                </tr>
                <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">Fixed Reverse Repo Rate</td>
                  <td className="px-4 py-3 text-center font-bold text-slate-700 dark:text-slate-300 tabular-nums">3.35%</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 tabular-nums">3.35%</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">Legacy facility under LAF (largely superseded by the SDF window).</td>
                </tr>
                <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">Cash Reserve Ratio (CRR)</td>
                  <td className="px-4 py-3 text-center font-bold text-slate-700 dark:text-slate-300 tabular-nums">4.50%</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 tabular-nums">4.50%</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">Mandatory cash balance banks must maintain with the RBI as % of NDTL.</td>
                </tr>
                <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">Statutory Liquidity Ratio (SLR)</td>
                  <td className="px-4 py-3 text-center font-bold text-slate-700 dark:text-slate-300 tabular-nums">18.00%</td>
                  <td className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 tabular-nums">18.00%</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">Mandatory reserve invested in approved gold, cash, and G-Secs.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* MAJOR BANKS REPO-LINKED HOME LOAN RATES (EBLR) */}
        <section id="bank-rates" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-4">
          <div>
            <h2 className="text-xl font-heading font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="size-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              Major Banks Repo-Linked Lending Rates (EBLR & RLLR)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Current floating home loan interest rate bands across top Indian lenders linked to the <span className="tabular-nums font-semibold">{repoRate}</span> Repo Rate.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { bank: 'State Bank of India (SBI)', type: 'EBLR Benchmark', band: '8.75% – 9.40%', spread: 'Repo + 3.25% onwards' },
              { bank: 'HDFC Bank', type: 'Repo Benchmark Rate', band: '8.80% – 9.50%', spread: 'Repo + 3.30% onwards' },
              { bank: 'ICICI Bank', type: 'I-EBLR', band: '8.85% – 9.55%', spread: 'Repo + 3.35% onwards' },
              { bank: 'Punjab National Bank (PNB)', type: 'RLLR Benchmark', band: '8.70% – 9.35%', spread: 'Repo + 3.20% onwards' },
              { bank: 'Bank of Baroda (BoB)', type: 'BRLLR', band: '8.65% – 9.30%', spread: 'Repo + 3.15% onwards' },
              { bank: 'Axis Bank', type: 'Repo Linked EBLR', band: '8.90% – 9.60%', spread: 'Repo + 3.40% onwards' },
            ].map(b => (
              <div key={b.bank} className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors space-y-1.5">
                <p className="font-heading font-bold text-sm text-slate-900 dark:text-white">{b.bank}</p>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500 dark:text-slate-400">{b.type}</span>
                  <span className="font-heading font-extrabold text-sm text-blue-700 dark:text-blue-400 tabular-nums">{b.band}</span>
                </div>
                <p className="text-[11px] text-slate-400 dark:text-slate-500">{b.spread}</p>
              </div>
            ))}
          </div>
        </section>

        {/* REVERSE REPO RATE VS SDF EXPLAINER (Captures Position 11.4 'reverse repo rate 2026' queries) */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-purple-100 dark:bg-purple-950/50 text-purple-800 dark:text-purple-300">
                <TrendingDown className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-xl font-heading font-bold text-slate-900 dark:text-white">
                  What is the Current Reverse Repo Rate in India (2026)?
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Fixed Reverse Repo (3.35%) vs Standing Deposit Facility (SDF at {sdfRate}) Explained
                </p>
              </div>
            </div>
            <span className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800 shrink-0 self-start sm:self-auto">
              Operative Floor: {sdfRate}
            </span>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Many market participants and loan applicants search for India&apos;s current &quot;reverse repo rate&quot;. In the modern RBI operating framework, liquidity absorption is managed primarily through the <strong>Standing Deposit Facility (SDF)</strong> rather than the legacy Fixed Reverse Repo window:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="p-5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/40 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-emerald-950 dark:text-emerald-200 text-sm">
                  1. Standing Deposit Facility (SDF) — {sdfRate}
                </h3>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-sm bg-emerald-200/80 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700">
                  Operative Floor
                </span>
              </div>
              <p className="text-xs text-emerald-900/85 dark:text-emerald-300/85 leading-relaxed">
                Introduced in April 2022, the SDF rate is set 25 basis points below the policy repo rate (currently <strong className="tabular-nums">{sdfRate}</strong>). When commercial banks deposit surplus funds overnight with the RBI, they receive {sdfRate}. Critically, the RBI does not need to provide government securities (G-Secs) as collateral for SDF deposits.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-slate-100/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/70 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-slate-900 dark:text-white text-sm">
                  2. Fixed Reverse Repo Rate — 3.35%
                </h3>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-sm bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-600">
                  Collateralized Window
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                The legacy Fixed Reverse Repo Rate remains on the books at <strong className="tabular-nums">3.35%</strong>. Because 3.35% is significantly lower than the {sdfRate} SDF rate, banks do not park discretionary surplus cash through this facility. It remains retained in the RBI&apos;s regulatory architecture for specific collateralized liquidity actions.
              </p>
            </div>
          </div>
        </section>

        {/* RATE HISTORY TABLE */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-heading font-bold text-navy dark:text-white flex items-center gap-2">
                <Percent className="size-5 text-amber-500" aria-hidden="true" />
                RBI Repo Rate History — Multi-Year Track Record
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Chronological record of Monetary Policy Committee decisions, rate changes, and policy stances.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-navy text-white">
                  <th className="text-left px-4 py-3 font-semibold text-white">MPC Meeting</th>
                  <th className="text-center px-4 py-3 font-semibold text-white">Repo Rate</th>
                  <th className="text-center px-4 py-3 font-semibold text-white">Change</th>
                  <th className="text-left px-4 py-3 font-semibold text-white">Policy Stance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {history.map((entry: any, i: number) => (
                  <tr key={entry.id} className={i % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50 dark:bg-slate-800/50'}>
                    <td className="px-4 py-3 font-medium text-navy dark:text-slate-200">{entry.meeting_name?.replace(/62st/gi, '62nd')}</td>
                    <td className="px-4 py-3 text-center font-bold text-blue-700 dark:text-blue-400 tabular-nums">{entry.repo_rate}</td>
                    <td className="px-4 py-3 text-center text-slate-700 dark:text-slate-300">
                      {entry.change_direction === 'cut' ? '⬇️' : entry.change_direction === 'hike' ? '⬆️' : '⏸'} {entry.change_amount || 'Unchanged'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{entry.stance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">
            * Historical rates compiled from official RBI Monetary Policy statements and gazettes.
          </p>
        </section>

        {/* FREQUENTLY ASKED QUESTIONS (FAQ) */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-2xl font-heading font-bold text-navy dark:text-white flex items-center gap-2">
              <HelpCircle className="size-6 text-amber-500" aria-hidden="true" />
              Frequently Asked Questions (FAQ)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Authoritative answers regarding current repo rates, MPC bi-monthly schedules, and bank lending impact.
            </p>
          </div>

          <div className="space-y-4">
            {[
              {
                q: 'From which date is the new RBI repo rate effective? (Effective Date & Implementation Schedule)',
                a: `The new policy repo rate of ${repoRate} stands adjusted with the 64th MPC resolution dated 4 December 2026 (Press Release 2026-2027/1638) for all RBI and interbank liquidity operations. For commercial bank retail borrowers (home loans, car loans, MSME credit) linked to External Benchmark Lending Rates (EBLR/RLLR), banks revise their benchmark lending rates following the announcement or on the borrower's next scheduled interest reset date.`,
              },
              {
                q: `What is the current repo rate of RBI in India? (${cleanRateDate})`,
                a: `The current RBI repo rate in India is ${repoRate} as of ${cleanRateDate}. This policy rate was hiked by 50 basis points (from 5.50% to 6.00%) at the 64th Monetary Policy Committee (MPC) meeting under the chairmanship of Governor Shri Sanjay Malhotra with a 5-1 vote and Calibrated Tightening stance retained. Because the MPC reviews rates bi-monthly, ${repoRate} remains India's operative benchmark lending rate until the next MPC resolution on ${nextMpc}.`,
              },
              {
                q: 'Why did banks (SBI, PNB, HDFC, Bank of Baroda) send SMS about EBLR/RLLR interest rate revisions?',
                a: `Under RBI guidelines on External Benchmark Linked Lending Rates (EBLR), commercial banks are required to adjust floating loan interest rates in tandem with repo rate revisions. Following the 50 bps repo rate hike to ${repoRate} on 4 December 2026 (after the earlier 25 bps hike in October 2026), leading public and private banks update their EBLR/RLLR benchmarks and notify borrowers via SMS on their scheduled reset window.`,
              },
              {
                q: 'What are the current SDF, MSF, Bank Rate, CRR, and SLR rates in India?',
                a: `Following the December 2026 policy hike, India's key policy interest rates and reserve requirements are: Policy Repo Rate: ${repoRate}, Standing Deposit Facility (SDF): ${sdfRate}, Marginal Standing Facility (MSF): ${msfRate}, Bank Rate: ${msfRate}, Fixed Reverse Repo Rate: 3.35%, Cash Reserve Ratio (CRR): 4.50%, and Statutory Liquidity Ratio (SLR): 18.00%.`,
              },
              {
                q: 'When is the next RBI MPC meeting in 2027?',
                a: `The next RBI Monetary Policy Committee meeting is scheduled for ${nextMpc}. The 3-day policy deliberation concludes on 5 February 2027 at 10:00 AM IST with the Governor's live policy resolution address and interest rate decision. Detailed meeting minutes of the 64th MPC are published on 18 December 2026.`,
              },
              {
                q: 'Will the RBI repo rate increase further or decrease in 2027?',
                a: "Near-term rate cuts are off the table because the MPC retained its 'Calibrated Tightening' stance and noted that the quantum and duration of the tightening cycle will depend on incoming data. With October 2026 CPI inflation hitting 6.1% and FY27 CPI projected at 5.3%, future decisions could involve another hike or a pause, not an early cut.",
              },
              {
                q: 'How does the current 6.00% repo rate affect floating home loan EMIs (SBI, HDFC, ICICI, PNB)?',
                a: `All floating-rate retail loans (home and personal loans) sanctioned by commercial banks are mandated by the RBI to be linked to External Benchmark Lending Rates (EBLR/RLLR). With the repo rate hiked by 50 bps to ${repoRate}, home loan interest rates move up accordingly across major lenders. A 50 bps hike adds approximately ₹32 per lakh in monthly EMI on a 20-year loan (approx. ₹960/month on a ₹30 lakh loan). Use our interactive calculator above to simulate your exact EMI impact.`,
              },
              {
                q: 'RBI Repo Rate 2026: Kab Se Lagu Hoga Aur Loan Par Kya Asar Padega? (यह कब से लागू होगा?)',
                a: 'RBI का नया रेपो रेट 6.00% (50 bps बढ़ोतरी के बाद) 4 दिसंबर 2026 की MPC घोषणा के साथ लागू (Adjusted) हो चुका है। बैंकों के होम लोन और पर्सनल लोन (EBLR/RLLR) पर यह अगली रीसेट तारीख या बैंक के अपडेट चक्र के अनुसार लागू होता है। 50 बेसिस पॉइंट की बढ़ोतरी से 20 साल के होम लोन पर प्रति 1 लाख रुपये पर लगभग ₹32 प्रति माह की EMI बढ़ोतरी होगी (यानी ₹30 लाख के लोन पर लगभग ₹960/महीना अधिक EMI)।',
              },
              {
                q: 'What is the difference between Repo Rate, SDF Rate, and MSF Rate?',
                a: `The Repo Rate (${repoRate}) is the primary benchmark rate at which RBI injects short-term liquidity to banks against government securities. The Standing Deposit Facility (SDF, ${sdfRate}) is the floor rate at which banks deposit surplus cash with RBI without collateral. The Marginal Standing Facility (MSF, ${msfRate}) is the penal ceiling rate for emergency overnight borrowing. The Fixed Reverse Repo Rate remains at 3.35%.`,
              },
              {
                q: 'Is the RBI repo rate different across Indian cities like Kolkata, Mumbai, or Delhi?',
                a: 'No. The RBI Policy Repo Rate is a sovereign benchmark determined by the Central Bank and applies uniformly across all states, union territories, and cities in India (including Kolkata, Mumbai, Delhi, Bengaluru, Chennai, and Hyderabad). Individual commercial bank lending spreads may vary based on your credit score and loan category, but the underlying benchmark rate is identical nationwide.',
              },
              {
                q: 'What is the current Bank Rate in India, and how does it affect MSMEs?',
                a: `The current Bank Rate is ${msfRate} (aligned with the Marginal Standing Facility rate). Beyond emergency borrowing, the Bank Rate serves as the statutory benchmark for commercial penalties. Under Section 16 of the MSMED Act, 2006, delayed payments to registered MSMEs attract mandatory compound monthly interest at three times the Bank Rate (${(parseFloat(msfRate) * 3).toFixed(2)}% p.a.).`,
              },
              {
                q: 'Why does the RBI repo rate not change every month?',
                a: 'Under Section 45ZB of the Reserve Bank of India Act, 1934, the Monetary Policy Committee is statutory mandated to meet at least four times a year, operating on a bi-monthly schedule (every 2 months: February, April, June, August, October, December). Rate decisions remain active throughout the two-month interim between meetings unless an extraordinary off-cycle meeting is convened.',
              },
              {
                q: 'What were the GDP growth and inflation forecasts in the latest MPC resolution?',
                a: 'In its December 2026 resolution, the RBI MPC revised real GDP growth for FY 2026-27 upward to 7.5% (Q2 actual: 7.9%, Q3: 7.5%, Q4: 7.1%, Q1 FY28: 7.2%, Q2 FY28: 7.3%) and headline CPI inflation to 5.3% (Q3: 6.3%, Q4: 6.1%, Q1 FY28: 5.8%, Q2 FY28: 5.3%).',
              }
            ].map((faq, i) => (
              <div key={i} className="border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-amber-300 dark:hover:border-amber-700/50 bg-slate-50/30 dark:bg-slate-800/20 transition-colors">
                <p className="font-heading font-bold text-slate-900 dark:text-white text-sm mb-2">Q: {faq.q}</p>
                <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">A: {faq.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* RELATED ARTICLES & FINANCIAL TOOLS */}
        <section className="bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="font-heading font-bold text-navy dark:text-white text-base flex items-center gap-2">
              <FileText className="size-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              In-Depth RBI Analysis &amp; Related Financial Intelligence
            </h3>
            <Link href="/category/rbi" className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline">
              View All RBI Updates →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {/* Latest December 2026 MPC Meeting Analysis Card */}
            <Link
              href="/updates/rbi-mpc-repo-rate-6-percent-december-2026"
              className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700/60 hover:border-amber-500 dark:hover:border-amber-500 hover:shadow-md transition-all group flex flex-col justify-between space-y-2 relative overflow-hidden"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-sm text-[10px] font-extrabold uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5">
                    <span className="size-1.5 rounded-full bg-emerald-600 animate-pulse" aria-hidden="true" />
                    Latest MPC Analysis (64th)
                  </span>
                  <ArrowRight className="size-4 text-slate-400 group-hover:text-amber-600 dark:group-hover:text-amber-400 group-hover:translate-x-0.5 transition-all" aria-hidden="true" />
                </div>
                <p className="font-heading font-bold text-sm text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors mt-1.5">
                  RBI Hikes Repo Rate by 50 bps to 6.00%: December 2026 Analysis
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Full 50 bps hike breakdown (PR 2026-2027/1638), SDF 5.75% &amp; MSF/Bank Rate 6.25%, 5-1 vote split, FY27 GDP &amp; CPI forecasts, and borrower impacts.
                </p>
              </div>
            </Link>

            {/* Board Resolution for Bank Loan / Facility */}
            <Link
              href="/documents/board-resolution-bank-loan"
              className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 hover:border-amber-400 dark:hover:border-amber-500 hover:shadow-xs transition-all group flex flex-col justify-between space-y-2"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-sm text-[10px] font-extrabold uppercase tracking-wider bg-purple-100 dark:bg-purple-950/60 text-purple-900 dark:text-purple-300 border border-purple-200 dark:border-purple-800 flex items-center gap-1">
                    <Building2 className="size-3" aria-hidden="true" />
                    Legal Template
                  </span>
                  <ArrowRight className="size-4 text-slate-400 group-hover:text-amber-600 dark:group-hover:text-amber-400 group-hover:translate-x-0.5 transition-all" aria-hidden="true" />
                </div>
                <p className="font-heading font-bold text-sm text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors mt-1.5">
                  Board Resolution for Bank Loan &amp; Credit Facilities
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Ready-to-use Companies Act compliant board resolution draft for availing term loans and cash credit from commercial banks.
                </p>
              </div>
            </Link>

            {/* All Corporate Compliance Tools */}
            <Link
              href="/tools"
              className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 hover:border-amber-400 dark:hover:border-amber-500 hover:shadow-xs transition-all group flex flex-col justify-between space-y-2"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-sm text-[10px] font-extrabold uppercase tracking-wider bg-blue-100 dark:bg-blue-950/60 text-blue-900 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center gap-1">
                    <Calculator className="size-3" aria-hidden="true" />
                    Free Calculators
                  </span>
                  <ArrowRight className="size-4 text-slate-400 group-hover:text-amber-600 dark:group-hover:text-amber-400 group-hover:translate-x-0.5 transition-all" aria-hidden="true" />
                </div>
                <p className="font-heading font-bold text-sm text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors mt-1.5">
                  Corporate Compliance &amp; Fee Calculators
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Access ROC fee calculators, CIN decoder, MSME fee estimators, and corporate governance toolkits.
                </p>
              </div>
            </Link>
          </div>
        </section>

        {/* DISCLAIMER & OFFICIAL ATTRIBUTION */}
        <div className="text-center text-xs text-slate-400 dark:text-slate-500 space-y-1 pt-4 border-t border-slate-200 dark:border-slate-800">
          <p>
            Last updated: {cleanRateDate} · Official Source: Reserve Bank of India Press Release No. 2026-2027/1264 &amp; 1265
          </p>
          <p>
            Disclaimer: Content provided for informational and corporate compliance intelligence purposes. For official regulatory circulars, visit rbi.org.in.
          </p>
        </div>

      </div>
    </div>
  )
}
