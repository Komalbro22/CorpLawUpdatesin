'use client'

import React, { useState, useMemo } from 'react'
import Link from 'next/link'
import { mcaForms } from '@/data/mca-forms'
import { calculateMCAFee, CalculatorParams } from '@/lib/calculatorUtils'
import DownloadGatewayModal from '@/components/DownloadGatewayModal'

const extraForms = [
  { slug: 'inc-22', formNumber: 'INC-22', formName: 'Notice of change of registered office', penaltyType: 'multiplier', penaltyRate: '2x to 12x normal fee', normalFeeStructure: 'capital_slab', concessionApplies: false },
  { slug: 'inc-24', formNumber: 'INC-24', formName: 'Application for change of name', penaltyType: 'multiplier', penaltyRate: '2x to 12x normal fee', normalFeeStructure: 'capital_slab', concessionApplies: false },
  { slug: 'inc-28', formNumber: 'INC-28', formName: 'Notice of order of Court/Tribunal', penaltyType: 'multiplier', penaltyRate: '2x to 12x normal fee', normalFeeStructure: 'capital_slab', concessionApplies: false },
  { slug: 'pas-4', formNumber: 'PAS-4', formName: 'Private Placement Offer Letter', penaltyType: 'multiplier', penaltyRate: '2x to 12x normal fee', normalFeeStructure: 'capital_slab', concessionApplies: false },
  { slug: 'sh-7', formNumber: 'SH-7', formName: 'Notice of alteration of share capital', penaltyType: 'multiplier', penaltyRate: '2x to 12x normal fee', normalFeeStructure: 'capital_slab', concessionApplies: false },
  { slug: 'chg-1', formNumber: 'CHG-1', formName: 'Creation of charge', penaltyType: 'multiplier', penaltyRate: '3x or 6x + Ad Valorem', normalFeeStructure: 'capital_slab', concessionApplies: false },
  { slug: 'chg-4', formNumber: 'CHG-4', formName: 'Particulars for satisfaction of charge', penaltyType: 'multiplier', penaltyRate: '3x or 6x normal fee', normalFeeStructure: 'capital_slab', concessionApplies: false },
  { slug: 'chg-9', formNumber: 'CHG-9', formName: 'Creation of charge (Debentures)', penaltyType: 'multiplier', penaltyRate: '3x or 6x + Ad Valorem', normalFeeStructure: 'capital_slab', concessionApplies: false },
  { slug: 'dir-3', formNumber: 'DIR-3', formName: 'Application for allotment of DIN', penaltyType: 'nil', penaltyRate: 'N/A', normalFeeStructure: 'flat', concessionApplies: false },
  { slug: 'dir-3-kyc', formNumber: 'DIR-3-KYC', formName: 'Director KYC', penaltyType: 'flat', penaltyRate: '₹5000', normalFeeStructure: 'flat', concessionApplies: false },
  { slug: 'stk-2', formNumber: 'STK-2', formName: 'Strike off company', penaltyType: 'flat', penaltyRate: '₹5000', normalFeeStructure: 'flat', concessionApplies: false },
  { slug: 'mgt-14', formNumber: 'MGT-14', formName: 'Filing of Resolutions and agreements', penaltyType: 'multiplier', penaltyRate: '2x to 12x normal fee', normalFeeStructure: 'capital_slab', concessionApplies: false },
  { slug: 'dpt-3', formNumber: 'DPT-3', formName: 'Return of Deposits & Exempted Receipts', penaltyType: 'multiplier', penaltyRate: '2x to 12x normal fee', normalFeeStructure: 'capital_slab', concessionApplies: false },
  { slug: 'ben-2', formNumber: 'BEN-2', formName: 'Return of SBO Disclosures', penaltyType: 'multiplier', penaltyRate: '2x to 12x normal fee', normalFeeStructure: 'capital_slab', concessionApplies: false },
  { slug: 'pas-6', formNumber: 'PAS-6', formName: 'Reconciliation of share capital audit', penaltyType: 'multiplier', penaltyRate: '2x to 12x normal fee', normalFeeStructure: 'capital_slab', concessionApplies: false },
  { slug: 'adt-3', formNumber: 'ADT-3', formName: 'Notice of resignation by auditor', penaltyType: 'multiplier', penaltyRate: '2x to 12x normal fee', normalFeeStructure: 'capital_slab', concessionApplies: false },
  { slug: 'cra-2', formNumber: 'CRA-2', formName: 'Appointment of Cost Auditor Intimation', penaltyType: 'multiplier', penaltyRate: '2x to 12x normal fee', normalFeeStructure: 'capital_slab', concessionApplies: false },
  { slug: 'cra-4', formNumber: 'CRA-4', formName: 'Filing of Cost Audit Report', penaltyType: 'multiplier', penaltyRate: '2x to 12x normal fee', normalFeeStructure: 'capital_slab', concessionApplies: false },
  { slug: 'aoc-5', formNumber: 'AOC-5', formName: 'Notice of address for keeping books of account', penaltyType: 'multiplier', penaltyRate: '2x to 12x normal fee', normalFeeStructure: 'capital_slab', concessionApplies: false },
  { slug: 'mgt-15', formNumber: 'MGT-15', formName: 'AGM Report of listed company', penaltyType: 'multiplier', penaltyRate: '2x to 12x normal fee', normalFeeStructure: 'capital_slab', concessionApplies: false },
  { slug: 'mbp-1', formNumber: 'MBP-1', formName: 'Disclosure of interest by directors', penaltyType: 'nil', penaltyRate: 'N/A (Physical)', normalFeeStructure: 'nil', concessionApplies: false },
  { slug: 'other-general', formNumber: 'Other General Form', formName: 'Any standard event-based MCA form', penaltyType: 'multiplier', penaltyRate: '2x to 12x normal fee', normalFeeStructure: 'capital_slab', concessionApplies: false }
]

export default function UnifiedCalculator() {
  const [selectedSlug, setSelectedSlug] = useState('aoc-4')
  const [companyType, setCompanyType] = useState('private')
  const [capital, setCapital] = useState<number>(100000)
  const [delay, setDelay] = useState<number>(0)
  
  // Specific states
  const [newCapital, setNewCapital] = useState<number>(500000)
  const [state, setState] = useState('maharashtra')
  const [isRepeatOffender, setIsRepeatOffender] = useState(false)
  const [chargeAmount, setChargeAmount] = useState<number>(1000000)
  const [showModal, setShowModal] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [isGatewayOpen, setIsGatewayOpen] = useState(false)

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      if (params.has('form')) setSelectedSlug(params.get('form')!)
      if (params.has('type')) setCompanyType(params.get('type')!)
      if (params.has('cap')) setCapital(Number(params.get('cap')))
      if (params.has('dly')) setDelay(Number(params.get('dly')))
      if (params.has('ncap')) setNewCapital(Number(params.get('ncap')))
      if (params.has('st')) setState(params.get('st')!)
      if (params.has('rep')) setIsRepeatOffender(params.get('rep') === '1')
      if (params.has('chg')) setChargeAmount(Number(params.get('chg')))
    }
  }, [])



  const copyShareLink = () => {
    const url = new URL(window.location.href)
    url.searchParams.set('form', selectedSlug)
    url.searchParams.set('type', companyType)
    url.searchParams.set('cap', capital.toString())
    url.searchParams.set('dly', delay.toString())
    if (selectedSlug === 'sh-7') url.searchParams.set('ncap', newCapital.toString())
    if (['sh-7', 'spice-plus', 'inc-32'].includes(selectedSlug)) url.searchParams.set('st', state)
    if (['inc-22', 'pas-3'].includes(selectedSlug)) url.searchParams.set('rep', isRepeatOffender ? '1' : '0')
    if (['chg-1', 'chg-4', 'chg-6', 'chg-9'].includes(selectedSlug)) url.searchParams.set('chg', chargeAmount.toString())
    
    navigator.clipboard.writeText(url.toString())
    setCopiedLink(true)
    setTimeout(() => setCopiedLink(false), 2000)
  }

  const allForms = useMemo(() => {
    const combined = [...mcaForms, ...extraForms]
    return combined.filter((v,i,a)=>a.findIndex(v2=>(v2.slug===v.slug))===i).sort((a, b) => a.formNumber.localeCompare(b.formNumber))
  }, [])

  const selectedForm = useMemo(() => allForms.find(f => f.slug === selectedSlug) || allForms[0], [allForms, selectedSlug])
  
  const isSpice = selectedForm.slug === 'spice-plus' || selectedForm.slug === 'inc-32'
  const isSH7 = selectedForm.slug === 'sh-7'
  const isCharge = ['chg-1', 'chg-4', 'chg-6', 'chg-9'].includes(selectedForm.slug)
  const isInc22Pas3 = ['inc-22', 'pas-3'].includes(selectedForm.slug)
  const isDir3Kyc = selectedForm.slug === 'dir-3-kyc'
  const isStk2 = selectedForm.slug === 'stk-2'
  const isDir3 = selectedForm.slug === 'dir-3'
  const isExtendedForm = ['aoc-4', 'mgt-7', 'mgt-7a'].includes(selectedSlug) || selectedSlug.startsWith('aoc-4')

  // Live Calculation using shared logic
  const result = useMemo(() => {
    const params: CalculatorParams = {
      formSlug: selectedForm.slug,
      companyType,
      capital,
      delayDays: delay,
      isRepeatOffender,
      newCapital,
      state,
      chargeAmount
    }
    return calculateMCAFee(params)
  }, [selectedForm, companyType, capital, delay, isRepeatOffender, newCapital, state, chargeAmount])

  const isInitialMount = React.useRef(true)
  React.useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false
      return
    }
    const timer = setTimeout(() => {
      fetch('/api/calculators/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          calculator_type: 'mca_late_fee',
          input_data: {
            formSlug: selectedForm.slug,
            companyType,
            capital,
            delayDays: delay,
          },
          result_data: {
            baseFee: result.baseFee,
            lateFee: result.lateFee,
            total: result.total,
          },
        }),
      }).catch(() => {})
    }, 1000)
    return () => clearTimeout(timer)
  }, [selectedForm.slug, companyType, capital, delay, result.baseFee, result.lateFee, result.total])

  const commonForms = useMemo(() => {
    const commonSlugs = ['aoc-4', 'mgt-7', 'dpt-3', 'adt-1', 'chg-1', 'pas-3', 'pas-6', 'spice-plus', 'msme-1', 'inc-22', 'dir-12', 'dir-3-kyc', 'inc-20a', 'mgt-14', 'sh-7']
    return commonSlugs.map(slug => {
      const form = allForms.find(f => f.slug === slug)
      if (!form) return null
      return {
        form,
        result: calculateMCAFee({
          formSlug: slug,
          companyType,
          capital,
          delayDays: delay,
          isRepeatOffender,
          newCapital,
          state,
          chargeAmount
        })
      }
    }).filter(Boolean)
  }, [allForms, companyType, capital, delay, isRepeatOffender, newCapital, state, chargeAmount])

  const handleDownloadPDF = async () => {
    const { default: jsPDF } = await import('jspdf')
    const { default: autoTable } = await import('jspdf-autotable')
    const { renderDocumentHeader, cleanTableData, renderSafeDisclaimer, renderPageFooters } = await import('@/lib/pdf/pdfUtils')
    const doc = new jsPDF()

    // Safe Non-Colliding Header
    const startY = renderDocumentHeader(doc, {
      title: `MCA Fee Calculation Estimate: Form ${selectedForm.formNumber}`,
      subtitle: selectedForm.formName,
      dateLabel: 'Assessment Date'
    })

    // Metadata Table (Guarantees wrap and clean layout)
    const metadataRows: [string, string][] = [
      ['Form Number & Name', `Form ${selectedForm.formNumber} - ${selectedForm.formName}`],
      ['Company Classification', companyType.toUpperCase()],
      ['Authorized / Nominal Capital', `INR ${capital.toLocaleString('en-IN')}`],
      ['Filing Delay Considered', `${delay} Day(s) Delay`],
    ]
    if (newCapital && newCapital > capital) {
      metadataRows.push(['New Increased Capital', `INR ${newCapital.toLocaleString('en-IN')}`])
    }
    if (chargeAmount && chargeAmount > 0) {
      metadataRows.push(['Charge Secured Amount', `INR ${chargeAmount.toLocaleString('en-IN')}`])
    }
    if (state) {
      metadataRows.push(['Jurisdiction / State', state.toUpperCase()])
    }

    autoTable(doc, {
      startY: startY,
      head: [['Assessment Parameter', 'Input Specification']],
      body: cleanTableData(metadataRows),
      theme: 'plain',
      styles: { fontSize: 8, cellPadding: 2, textColor: [30, 41, 59] },
      headStyles: { fontStyle: 'bold', fillColor: [241, 245, 249], textColor: [15, 23, 42] },
      columnStyles: {
        0: { cellWidth: 65, fontStyle: 'bold', textColor: [51, 65, 85] },
        1: { cellWidth: 'auto' }
      },
      margin: { left: 14, right: 14 }
    })

    // Fee breakdown table
    const afterMeta = (doc as any).lastAutoTable.finalY + 6
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(15, 23, 42)
    doc.text('MCA21 Portal Fee Payable Breakdown', 14, afterMeta)

    const tableData: any[] = [
      ['Normal Government Filing Fee', `INR ${result.baseFee.toLocaleString('en-IN')}`],
      ['Additional Fee (Late Filing Penalty)', `INR ${result.lateFee.toLocaleString('en-IN')}`],
    ]
    if (result.stampDuty > 0) tableData.push(['Estimated Stamp Duty (State Surcharge)', `INR ${result.stampDuty.toLocaleString('en-IN')}`])
    if (result.adValoremFee > 0) tableData.push(['Ad Valorem Fee (Section 77)', `INR ${result.adValoremFee.toLocaleString('en-IN')}`])
    
    tableData.push([
      { content: 'TOTAL MCA21 PORTAL PAYABLE', styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
      { content: `INR ${result.total.toLocaleString('en-IN')}`, styles: { fontStyle: 'bold', fillColor: [241, 245, 249], textColor: [15, 23, 42] } }
    ])

    autoTable(doc, {
      startY: afterMeta + 3,
      head: [['Fee Component', 'Amount (INR)']],
      body: cleanTableData(tableData),
      theme: 'grid',
      headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5 },
      bodyStyles: { textColor: [15, 23, 42], fontSize: 8 },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { cellWidth: 'auto' },
        1: { cellWidth: 50, halign: 'right' }
      },
      margin: { left: 14, right: 14 }
    })

    // Safe Disclaimer
    const afterTable = (doc as any).lastAutoTable.finalY + 6
    const disclaimer = "DISCLAIMER: This is an indicative estimate for planning purposes only based on the Companies (Registration Offices and Fees) Rules, 2014. It does not constitute legal advice or an official fee challan. Actual statutory fees are determined strictly at the time of filing on the MCA21 portal. Always verify final challan values on MCA21 portal before filing."
    renderSafeDisclaimer(doc, disclaimer, afterTable, { fontSize: 7 })

    renderPageFooters(doc, `Form ${selectedForm.formNumber} MCA Fee Estimate`)

    doc.save(`MCA_Fee_Estimate_${selectedForm.formNumber}.pdf`)
  }

  return (
    <div className="bg-white dark:bg-slate-900 rounded-[16px] shadow-xs border border-slate-200 dark:border-slate-800 p-8 w-full max-w-4xl mx-auto mb-16 relative overflow-hidden font-inter transition-colors duration-200">
      <div className="absolute top-0 right-0 size-32 bg-blue-50 dark:bg-blue-950/20 rounded-bl-full pointer-events-none" aria-hidden="true" />
      
      <div className="mb-8">
        <h2 className="text-3xl font-bold text-slate-900 dark:text-white mb-2 tracking-tight">
          MCA Fee Calculator
        </h2>
        <p className="text-base text-slate-500 dark:text-slate-400">
          Professional institutional calculator to estimate applicable statutory MCA filing fees and late multipliers based on selected assumptions.
        </p>
      </div>

      {/* Quick Select Popular Forms */}
      <div className="mb-6">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mb-2">Quick Select Popular Forms:</span>
        <div className="flex flex-wrap gap-2">
          {[
            { slug: 'aoc-4', label: 'AOC-4 (Financial Statements)' },
            { slug: 'mgt-7', label: 'MGT-7 (Annual Return)' },
            { slug: 'mgt-7a', label: 'MGT-7A (Small Co/OPC)' },
            { slug: 'pas-3', label: 'PAS-3 (Allotment of Shares)' },
            { slug: 'adt-1', label: 'ADT-1 (Auditor)' },
            { slug: 'chg-1', label: 'CHG-1 (Charges)' },
            { slug: 'sh-7', label: 'SH-7 (Share Capital)' },
            { slug: 'inc-22', label: 'INC-22 (Registered Office)' },
            { slug: 'dir-12', label: 'DIR-12 (Directors)' },
            { slug: 'dir-3-kyc', label: 'DIR-3 KYC' },
            { slug: 'inc-20a', label: 'INC-20A (Commencement)' },
            { slug: 'spice-plus', label: 'SPICe+ (Incorporation)' },
            { slug: 'pas-6', label: 'PAS-6 (Share Capital)' },
            { slug: 'msme-1', label: 'MSME-1 (Vendor Dues)' }
          ].map(item => (
            <button
              key={item.slug}
              type="button"
              onClick={() => setSelectedSlug(item.slug)}
              className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all ${
                selectedSlug === item.slug
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {isExtendedForm && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs sm:text-sm flex items-start gap-3 shadow-xs">
          <span className="text-base select-none mt-0.5">📢</span>
          <div className="leading-relaxed font-medium">
            <strong>FY 2025-26 extension (MCA General Circular No. 05/2026):</strong> file AOC-4 by 31 December 2026 and MGT-7/MGT-7A by 31 January 2027 with no additional fee.
          </div>
        </div>
      )}

      <form 
        className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-6 mb-8"
      >
        {/* Basic Inputs */}
        <div className="flex flex-col">
          <label htmlFor="mca-form-select" className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Form Type</label>
          <select
            id="mca-form-select"
            name="form_slug"
            value={selectedSlug}
            onChange={e => setSelectedSlug(e.target.value)}
            className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-[4px] px-3 py-2.5 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-hidden transition-all shadow-xs"
          >
            {allForms.map(form => (
              <option key={form.slug} value={form.slug}>
                {form.formNumber} — {form.formName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col">
          <label htmlFor="mca-company-type-select" className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Company Type</label>
          <select
            id="mca-company-type-select"
            name="company_type"
            value={companyType}
            onChange={e => setCompanyType(e.target.value)}
            disabled={isSpice || isDir3Kyc || isDir3 || isStk2}
            className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-[4px] px-3 py-2.5 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-hidden transition-all shadow-xs disabled:bg-slate-50 dark:disabled:bg-slate-800/40 disabled:text-slate-400 dark:disabled:text-slate-500"
          >
            <option value="private">Private Limited Company</option>
            <option value="public">Public Limited Company</option>
            <option value="opc">One Person Company (OPC)</option>
            <option value="small">Small Company</option>
          </select>
        </div>

        <div className="flex flex-col">
          <label htmlFor="mca-capital-input" className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Authorized Capital (₹)</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 font-medium select-none" aria-hidden="true">₹</span>
            <input
              id="mca-capital-input"
              type="number"
              name="capital"
              min="0"
              value={capital}
              onChange={e => setCapital(Number(e.target.value))}
              disabled={isDir3Kyc || isDir3 || isStk2}
              className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-[4px] pl-8 pr-3 py-2.5 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-hidden transition-all shadow-xs disabled:bg-slate-50 dark:disabled:bg-slate-800/40 disabled:text-slate-400 dark:disabled:text-slate-500 tabular-nums"
            />
          </div>
        </div>

        <div className="flex flex-col">
          <label htmlFor="mca-delay-input" className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Delay in filing (days)</label>
          <input
            id="mca-delay-input"
            type="number"
            name="delay_days"
            min="0"
            value={delay}
            onChange={e => setDelay(Number(e.target.value))}
            disabled={isSpice || isDir3 || isStk2}
            className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-[4px] px-3 py-2.5 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-hidden transition-all shadow-xs disabled:bg-slate-50 dark:disabled:bg-slate-800/40 disabled:text-slate-400 dark:disabled:text-slate-500 tabular-nums"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
            For FY 2025-26: if the actual filing date is on or before the extended date (AOC-4: 31 Dec 2026; MGT-7/MGT-7A: 31 Jan 2027), enter 0 days — no additional fee applies even if the statutory date has passed. If filing after the extended date, count delay days from the ORIGINAL statutory due date (AOC-4: 30 Oct 2026 for a 30 Sep AGM, 27 Sep 2026 for OPC; MGT-7/MGT-7A: 60 days from AGM, 29 Nov 2026 for a 30 Sep AGM), not from the extended date.
          </p>
        </div>

        {/* Conditional Inputs */}
        {(isSH7 || isSpice) && (
          <>
            {isSH7 && (
              <div className="flex flex-col">
                <label htmlFor="mca-new-capital-input" className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">New Capital (₹)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 font-medium select-none" aria-hidden="true">₹</span>
                  <input
                    id="mca-new-capital-input"
                    type="number"
                    min="0"
                    value={newCapital}
                    onChange={e => setNewCapital(Number(e.target.value))}
                    className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-[4px] pl-8 pr-3 py-2.5 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-hidden transition-all shadow-xs tabular-nums"
                  />
                </div>
              </div>
            )}
            <div className="flex flex-col">
              <label htmlFor="mca-state-select" className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Registered State</label>
              <select
                id="mca-state-select"
                value={state}
                onChange={e => setState(e.target.value)}
                className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-[4px] px-3 py-2.5 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-hidden transition-all shadow-xs"
              >
                <option value="andhrapradesh">Andhra Pradesh</option>
                <option value="bihar">Bihar</option>
                <option value="delhi">Delhi</option>
                <option value="gujarat">Gujarat</option>
                <option value="karnataka">Karnataka</option>
                <option value="madhyapradesh">Madhya Pradesh</option>
                <option value="maharashtra">Maharashtra</option>
                <option value="punjab">Punjab</option>
                <option value="rajasthan">Rajasthan</option>
                <option value="tamilnadu">Tamil Nadu</option>
                <option value="telangana">Telangana</option>
                <option value="other">Other States</option>
              </select>
            </div>
          </>
        )}

        {isCharge && (
          <div className="flex flex-col">
            <label htmlFor="mca-charge-amount-input" className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Amount Secured (₹)</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 font-medium select-none" aria-hidden="true">₹</span>
              <input
                id="mca-charge-amount-input"
                type="number"
                min="0"
                value={chargeAmount}
                onChange={e => setChargeAmount(Number(e.target.value))}
                className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-[4px] pl-8 pr-3 py-2.5 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-hidden transition-all shadow-xs tabular-nums"
              />
            </div>
          </div>
        )}

        {isInc22Pas3 && (
          <div className="flex flex-col justify-end">
            <label htmlFor="mca-repeat-offender" className="flex items-center space-x-3 cursor-pointer p-2 rounded-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
              <input
                id="mca-repeat-offender"
                type="checkbox"
                name="is_repeat_offender"
                checked={isRepeatOffender}
                onChange={e => setIsRepeatOffender(e.target.checked)}
                className="size-5 text-blue-600 border-slate-300 dark:border-slate-700 rounded-sm focus:ring-blue-600 dark:bg-slate-800"
              />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Apply higher fee (Repeat delay)</span>
            </label>
          </div>
        )}
      </form>

      {/* Live Result Card */}
      <div className="p-6 rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-linear-to-br from-blue-50/50 via-white to-slate-50 dark:from-slate-800/90 dark:via-slate-900 dark:to-slate-950 shadow-xs mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-blue-100 dark:border-slate-800">
          <div>
            <span className="text-xs font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wider">Total Portal Payable</span>
            <div className="text-3xl md:text-4xl font-extrabold text-slate-900 dark:text-white tabular-nums flex items-baseline mt-1">
              <span className="text-2xl mr-1 text-slate-400 dark:text-slate-500 font-medium">₹</span>
              {result.total.toLocaleString('en-IN')}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Form {selectedForm.formNumber} • {companyType.toUpperCase()} • ₹{capital.toLocaleString('en-IN')} Nominal Capital
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsGatewayOpen(true)}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs hover:shadow-sm"
            >
              <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
              Download PDF Report
            </button>
            <button
              onClick={() => setShowModal(true)}
              className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-xl text-xs font-bold transition-colors"
            >
              Full Breakdown View
            </button>
            <button
              onClick={copyShareLink}
              className="px-3 py-2.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              {copiedLink ? '✓ Copied!' : 'Share Link'}
            </button>
          </div>
        </div>

        {/* Breakdown Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 py-4 border-b border-blue-100 dark:border-slate-800 text-xs">
          <div>
            <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Normal Filing Fee</span>
            <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">₹ {result.baseFee.toLocaleString('en-IN')}</span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Additional Late Fee</span>
            <span className={`text-sm font-bold tabular-nums ${result.lateFee > 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white'}`}>
              ₹ {result.lateFee.toLocaleString('en-IN')}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Stamp Duty / Ad Valorem</span>
            <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
              {(result.stampDuty > 0 || result.adValoremFee > 0)
                ? `₹ ${(result.stampDuty + result.adValoremFee).toLocaleString('en-IN')}`
                : '₹ 0'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Filing Delay</span>
            <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
              {delay > 0 ? `${delay} Days` : '0 Days (On-Time)'}
            </span>
          </div>
        </div>

        {/* Warning / Guidance Text */}
        {result.warningText && (
          <div className="pt-3 flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="text-blue-600 dark:text-blue-400 font-bold shrink-0">ℹ️ Statutory Note:</span>
            <span>{result.warningText}</span>
          </div>
        )}

        {/* Dedicated Workspace Cross-Link if applicable */}
        {(selectedForm.slug === 'mgt-7' || selectedForm.slug === 'mgt-7a' || selectedForm.slug === 'aoc-4' || selectedForm.slug === 'dpt-3' || selectedForm.slug === 'dir-3-kyc' || selectedForm.slug === 'adt-1' || selectedForm.slug === 'chg-1' || selectedForm.slug === 'inc-20a' || selectedForm.slug === 'mgt-14' || selectedForm.slug === 'sh-7') && (
          <div className="mt-4 pt-3 border-t border-blue-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs bg-white/70 dark:bg-slate-900/70 p-3 rounded-lg border border-blue-200/60 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-slate-700 dark:text-slate-300 font-medium">
                {selectedForm.slug.startsWith('mgt-7') && 'Need 60-day AGM calendar date engine, Small Co evaluation (G.S.R. 880(E)) & MGT-8 check?'}
                {selectedForm.slug === 'aoc-4' && 'Need 30-day AGM vs 180-day OPC engine, Small Co cash flow exemption & Section 137(3) penalty calculator?'}
                {selectedForm.slug === 'dpt-3' && 'Need Circular 02/2026 fee waiver check, 18 Rule 2(1)(c) exclusions & Rule 21 penalty calculator?'}
                {selectedForm.slug === 'dir-3-kyc' && 'Need triennial cycle calculator (G.S.R. 943(E)), 30-day change tracker & DIN reactivation memo?'}
                {selectedForm.slug === 'adt-1' && 'Need 15-day auditor appointment calculator & printable ROC fee report?'}
                {selectedForm.slug === 'chg-1' && 'Need 30-60-120 day ad-valorem matrices & Regional Director condonation check?'}
                {selectedForm.slug === 'inc-20a' && 'Need 180-day incorporation countdown, Section 10A(2) per-officer penalties & Section 446B relief?'}
                {selectedForm.slug === 'mgt-14' && 'Need Section 117 purpose checker, Table B multipliers (2× to 12×), Section 117(2) penalties & 300-day condonation rules?'}
                {selectedForm.slug === 'sh-7' && 'Need incremental capital registration fees, Table B multipliers, stamp duty on MOA & Section 64(2) penalties?'}
              </span>
            </div>
            <Link
              href={`/tools/fee-calculator/companies/${selectedForm.slug}`}
              className="font-bold text-blue-600 dark:text-blue-400 hover:underline shrink-0"
            >
              Open Dedicated {selectedForm.formNumber} Workspace →
            </Link>
          </div>
        )}
      </div>

      {/* Quick Compare Common Forms */}
      <div className="mt-8 pt-8 border-t border-slate-200 dark:border-slate-800">
        <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Quick Compare: Common Company Forms</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">See how your current inputs (Company Type, Capital, Delay) affect the most frequently filed MCA forms simultaneously.</p>
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Form</th>
                <th className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Normal Fee</th>
                <th className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Late Penalty</th>
                <th className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Other (Stamp Duty / Ad Valorem)</th>
                <th className="px-4 py-3 font-bold text-slate-900 dark:text-white text-right">Total Payable</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {commonForms.map((item: any) => (
                <tr key={item.form.slug} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="px-4 py-3 font-bold text-blue-700 dark:text-blue-400">
                    <Link href={`/tools/fee-calculator/companies/${item.form.slug}`} className="hover:underline inline-flex items-center gap-1.5">
                      <span>{item.form.formNumber}</span>
                      {['mgt-7', 'mgt-7a', 'aoc-4', 'dpt-3', 'dir-3-kyc', 'adt-1', 'chg-1', 'inc-20a', 'pas-6', 'spice-plus', 'dir-12', 'msme-1', 'pas-3', 'mgt-14', 'sh-7'].includes(item.form.slug) && (
                        <span className="text-[10px] bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded-sm font-medium">Dedicated</span>
                      )}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300 tabular-nums">₹{item.result.baseFee.toLocaleString()}</td>
                  <td className={`px-4 py-3 tabular-nums ${item.result.lateFee > 0 ? 'text-red-600 dark:text-red-400 font-bold' : 'text-slate-600 dark:text-slate-300'}`}>
                    ₹{item.result.lateFee.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300 tabular-nums">
                    {(item.result.stampDuty > 0 || item.result.adValoremFee > 0) 
                      ? `₹${(item.result.stampDuty + item.result.adValoremFee).toLocaleString()}` 
                      : '-'}
                  </td>
                  <td className="px-4 py-3 font-bold text-slate-900 dark:text-white text-right tabular-nums">₹{item.result.total.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 p-3 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 rounded-xl text-xs text-amber-900 dark:text-amber-300 leading-relaxed">
          <strong className="font-semibold">Statutory Disclaimer:</strong> Fees and late filing multipliers are estimated based on published schedules under the Companies (Registration Offices and Fees) Rules, 2014 and Companies Act, 2013. Always verify final challan values on MCA21 portal before filing.
        </div>
      </div>

      {/* Modal Overlay */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl flex flex-col md:flex-row w-full max-w-3xl overflow-hidden relative animate-in zoom-in-95 duration-200 border border-slate-200 dark:border-slate-800">
            
            {/* Mobile Close Button */}
            <button
              onClick={() => setShowModal(false)}
              aria-label="Close modal"
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 z-10 p-1 md:hidden bg-white dark:bg-slate-800 rounded-full shadow-xs"
            >
              <svg className="size-6" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>

            {/* Left side - Breakdown */}
            <div className="flex-1 p-8 md:p-10">
              <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 tracking-wider mb-6">FEE BREAKDOWN</h3>
              
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-1 font-medium">Total Payable</p>
              <div className="text-[2.75rem] font-bold text-slate-900 dark:text-white mb-10 tabular-nums flex items-baseline leading-none">
                <span className="text-[1.5rem] mr-1 text-slate-400 dark:text-slate-500 font-medium">₹</span>
                {result.total.toLocaleString()}
              </div>

              <div className="flex justify-between py-4 border-b border-slate-100 dark:border-slate-800 text-sm">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Normal filing fee</span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums">₹ {result.baseFee.toLocaleString()}</span>
              </div>
              
              {result.lateFee > 0 && (
                <div className="flex justify-between py-4 border-b border-slate-100 dark:border-slate-800 text-sm">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Additional fee (late filing)</span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">₹ {result.lateFee.toLocaleString()}</span>
                </div>
              )}

              {(result.stampDuty > 0 || result.adValoremFee > 0) && (
                <div className="flex justify-between py-4 border-b border-slate-100 dark:border-slate-800 text-sm">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">{result.stampDuty > 0 ? 'Estimated Stamp Duty' : 'Ad Valorem Fee'}</span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">₹ {(result.stampDuty || result.adValoremFee).toLocaleString()}</span>
                </div>
              )}

              {result.warningText && (
                <div className="mt-8 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-[8px] p-4 flex gap-3 text-sm text-amber-900 dark:text-amber-200">
                  <span className="text-amber-500 select-none" aria-hidden="true">⚠️</span>
                  <span dangerouslySetInnerHTML={{__html: result.warningText}} className="font-medium leading-relaxed"></span>
                </div>
              )}

              <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                <strong>Statutory Disclaimer:</strong> Indicative calculation for planning purposes based on Companies (Registration Offices and Fees) Rules, 2014. Always verify final challan values on MCA21 portal before filing.
              </div>
            </div>

            {/* Right side - Black Callout Box */}
            <div className="w-full md:w-[320px] bg-[#0a0a0a] dark:bg-slate-950 p-8 md:p-10 text-white flex flex-col justify-center relative border-t md:border-t-0 md:border-l border-slate-800">
              {/* Desktop Close Button */}
              <button
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
                className="absolute top-4 right-4 text-slate-400 hover:text-white z-10 p-1 rounded-full hidden md:block transition-colors"
              >
                 <svg className="size-6" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
              
              <h4 className="text-[1.35rem] font-bold mb-5 leading-snug">
                Your filing is now <span className="tabular-nums">₹{result.total.toLocaleString()}</span>
                {result.lateFee > 0 && selectedForm.penaltyType === 'per_day' ? ', and growing by ₹100 every day.' : '.'}
              </h4>
              
              <p className="text-[0.9rem] text-slate-400 mb-8 leading-relaxed font-medium">
                Need this for your records or clients? Generate a professional PDF estimate containing the full breakdown, penalty rules, and official disclaimers.
              </p>
              
              <button 
                onClick={() => setIsGatewayOpen(true)} 
                className="w-full bg-white text-black font-bold py-3.5 px-4 rounded-[6px] hover:bg-slate-100 transition-colors flex items-center justify-center gap-2 shadow-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-amber-500"
              >
                 Download Detailed PDF <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Universal Download Gateway Modal */}
      <DownloadGatewayModal
        isOpen={isGatewayOpen}
        onClose={() => setIsGatewayOpen(false)}
        fileName={`MCA_Fee_Estimate_${selectedForm.formNumber}.pdf`}
        fileType="pdf"
        docTitle={`MCA Fee Assessment: Form ${selectedForm.formNumber}`}
        onProceedDownload={handleDownloadPDF}
      />
    </div>
  )
}
