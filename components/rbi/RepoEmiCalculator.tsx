'use client'

import React, { useState, useMemo } from 'react'
import { Calculator, TrendingUp, TrendingDown } from 'lucide-react'

interface ScenarioRow {
  label: string
  delta: number
  isHike: boolean
}

const SCENARIOS: ScenarioRow[] = [
  { label: '+25 bps (+0.25%)', delta: 0.25, isHike: true },
  { label: '+50 bps (+0.50%)', delta: 0.50, isHike: true },
  { label: '−25 bps (−0.25%)', delta: -0.25, isHike: false },
  { label: '−50 bps (−0.50%)', delta: -0.50, isHike: false },
]

export default function RepoEmiCalculator() {
  const [loanAmount, setLoanAmount] = useState<number>(5000000) // ₹50 Lakhs
  const [currentRate, setCurrentRate] = useState<number>(9.25) // Typical 6.00% repo + 3.25% spread
  const [tenureYears, setTenureYears] = useState<number>(20) // 20 years

  const calculateEmi = (p: number, annualRate: number, years: number) => {
    if (annualRate <= 0 || years <= 0 || p <= 0) return 0
    const r = annualRate / 12 / 100
    const n = years * 12
    return Math.round((p * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1))
  }

  const totalMonths = tenureYears * 12
  const currentEmi = useMemo(
    () => calculateEmi(loanAmount, currentRate, tenureYears),
    [loanAmount, currentRate, tenureYears]
  )
  const currentTotalInterest = currentEmi * totalMonths - loanAmount

  const scenarioResults = useMemo(
    () =>
      SCENARIOS.map((s) => {
        const newRate = Math.max(0.1, Number((currentRate + s.delta).toFixed(2)))
        const newEmi = calculateEmi(loanAmount, newRate, tenureYears)
        const monthlyDiff = newEmi - currentEmi
        const totalDiff = monthlyDiff * totalMonths
        return { ...s, newRate, newEmi, monthlyDiff, totalDiff }
      }),
    [loanAmount, currentRate, tenureYears, currentEmi, totalMonths]
  )

  const formatLakhs = (val: number) => {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`
    return `₹${(val / 100000).toFixed(1)} Lakh`
  }

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-[#0B132B] text-[#D4AF37] shadow-xs">
            <Calculator className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-heading font-bold text-xl text-slate-900 dark:text-white">
              EMI Impact Calculator (±25 bps / ±50 bps)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Simulate how a +25/+50 bps hike or −25/−50 bps reduction in your EBLR/RLLR loan rate changes your monthly EMI and total interest.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* INPUT CONTROLS */}
        <div className="lg:col-span-5 space-y-5">
          <div className="space-y-2">
            <div className="flex justify-between items-center text-sm font-semibold">
              <label htmlFor="emi-loan-amount" className="text-slate-700 dark:text-slate-300">
                Loan Amount
              </label>
              <span className="font-heading font-bold text-sm text-[#0B132B] dark:text-[#D4AF37] bg-amber-50 dark:bg-amber-950/40 px-2.5 py-0.5 rounded-lg border border-amber-200 dark:border-amber-800/50 tabular-nums">
                {formatLakhs(loanAmount)}
              </span>
            </div>
            <input
              id="emi-loan-amount"
              type="range"
              min={500000}
              max={20000000}
              step={100000}
              value={loanAmount}
              onChange={(e) => setLoanAmount(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-[#0B132B] dark:accent-[#D4AF37]"
            />
            <div className="flex justify-between text-[11px] text-slate-400 dark:text-slate-500 font-medium tabular-nums">
              <span>₹5 Lakh</span>
              <span>₹50 Lakh</span>
              <span>₹1 Cr</span>
              <span>₹2 Cr</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center text-sm font-semibold">
              <label htmlFor="emi-interest-rate" className="text-slate-700 dark:text-slate-300">
                Current Interest Rate
              </label>
              <span className="font-heading font-bold text-sm text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2.5 py-0.5 rounded-lg border border-blue-200 dark:border-blue-800/50 tabular-nums">
                {currentRate.toFixed(2)}% p.a.
              </span>
            </div>
            <input
              id="emi-interest-rate"
              type="range"
              min={6.5}
              max={13.0}
              step={0.05}
              value={currentRate}
              onChange={(e) => setCurrentRate(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-600 dark:accent-blue-500"
            />
            <div className="flex justify-between text-[11px] text-slate-400 dark:text-slate-500 font-medium tabular-nums">
              <span>6.50%</span>
              <span>9.25% (Typical EBLR)</span>
              <span>13.00%</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center text-sm font-semibold">
              <label htmlFor="emi-tenure" className="text-slate-700 dark:text-slate-300">
                Remaining Tenure
              </label>
              <span className="font-heading font-bold text-sm text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 tabular-nums">
                {tenureYears} Yrs ({totalMonths} mo)
              </span>
            </div>
            <input
              id="emi-tenure"
              type="range"
              min={1}
              max={30}
              step={1}
              value={tenureYears}
              onChange={(e) => setTenureYears(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-slate-700 dark:accent-slate-400"
            />
            <div className="flex justify-between text-[11px] text-slate-400 dark:text-slate-500 font-medium tabular-nums">
              <span>1 Yr</span>
              <span>10 Yrs</span>
              <span>20 Yrs</span>
              <span>30 Yrs</span>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-4">
            <span className="text-[11px] uppercase tracking-wider font-bold text-slate-400 dark:text-slate-500">
              Current Monthly EMI
            </span>
            <p className="font-heading font-black text-3xl text-slate-900 dark:text-white mt-0.5 tabular-nums">
              ₹{currentEmi.toLocaleString('en-IN')}
              <span className="text-xs font-normal text-slate-400 dark:text-slate-500">/mo</span>
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              Total Interest Payable: ₹{currentTotalInterest.toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {/* SCENARIO COMPARISON */}
        <div className="lg:col-span-7 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Rate Change Scenarios (Hike vs Reduction)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {scenarioResults.map((row) => {
              const absMonthly = Math.abs(row.monthlyDiff)
              const absTotal = Math.abs(row.totalDiff)
              return (
                <div
                  key={row.label}
                  className={`p-4 rounded-xl border space-y-2 ${
                    row.isHike
                      ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200/80 dark:border-rose-900/40'
                      : 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold ${
                        row.isHike
                          ? 'text-rose-800 dark:text-rose-300'
                          : 'text-emerald-800 dark:text-emerald-300'
                      }`}
                    >
                      {row.isHike ? (
                        <TrendingUp className="size-3.5" aria-hidden="true" />
                      ) : (
                        <TrendingDown className="size-3.5" aria-hidden="true" />
                      )}
                      {row.label}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                      New Rate: {row.newRate.toFixed(2)}%
                    </span>
                  </div>
                  <div>
                    <p className="font-heading font-black text-lg text-slate-900 dark:text-white tabular-nums">
                      ₹{row.newEmi.toLocaleString('en-IN')}
                      <span className="text-[11px] font-normal text-slate-500">/mo</span>
                    </p>
                    <p
                      className={`text-xs font-bold tabular-nums ${
                        row.isHike
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {row.monthlyDiff >= 0 ? '+' : '−'}₹{absMonthly.toLocaleString('en-IN')}/mo (
                      {row.totalDiff >= 0 ? '+' : '−'}₹{absTotal.toLocaleString('en-IN')} total)
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 pt-1">
            * Under RBI EBLR guidelines, banks reset floating retail loan rates at least once every quarter following policy rate changes.
          </p>
        </div>
      </div>
    </div>
  )
}
