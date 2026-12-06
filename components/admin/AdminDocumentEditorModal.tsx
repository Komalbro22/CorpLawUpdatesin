'use client'

import React, { useState } from 'react'
import { X, Loader2, Eye, Plus, Trash2 } from 'lucide-react'
import { useToast } from '@/components/Toast'
import { renderDocumentMarkdownToHtml } from '@/lib/documents/placeholder-renderer'

interface TemplateField {
  id: string
  label: string
  type: 'text' | 'textarea' | 'date' | 'select'
  placeholder?: string
  required: boolean
  help_text?: string
  options?: string[]
  pattern?: string
}

const TOPIC_CATEGORIES = [
  { slug: 'board_resolution', label: 'Board Resolutions' },
  { slug: 'shareholders_meeting', label: 'Shareholder Meetings & Resolutions' },
  { slug: 'director_compliance', label: 'Director Compliance' },
  { slug: 'company_drafts', label: 'Company Drafts' },
  { slug: 'agreements', label: 'Agreements' },
  { slug: 'commercial_contracts', label: 'Commercial Contracts' },
  { slug: 'banking_finance', label: 'Banking & Finance' },
  { slug: 'real_estate', label: 'Real Estate & Property' },
  { slug: 'notices', label: 'Notices' },
  { slug: 'appointments', label: 'Appointment Letters' },
]

interface AdminDocumentEditorModalProps {
  initialDoc: any | null // null = Create New Document
  onClose: () => void
  onSaved: () => void
}

export default function AdminDocumentEditorModal({
  initialDoc,
  onClose,
  onSaved,
}: AdminDocumentEditorModalProps) {
  const { showToast } = useToast()
  const isNew = !initialDoc?.id && !initialDoc?.slug

  const [title, setTitle] = useState(initialDoc?.title || initialDoc?.name || '')
  const [slug, setSlug] = useState(initialDoc?.slug || '')
  const [docType, setDocType] = useState<string>(initialDoc?.doc_type || 'template')
  const [category, setCategory] = useState(initialDoc?.category || 'board_resolution')
  const [status, setStatus] = useState<string>(initialDoc?.status || 'draft')
  const [parentSetSlug, setParentSetSlug] = useState(initialDoc?.set_slug || '')
  const [stepNumber, setStepNumber] = useState<string>(
    initialDoc?.step_number ? String(initialDoc.step_number) : ''
  )
  const [governingSection, setGoverningSection] = useState(initialDoc?.governing_section || '')
  const [whoSigns, setWhoSigns] = useState(initialDoc?.who_signs || '')
  const [whenFiled, setWhenFiled] = useState(initialDoc?.when_filed || '')
  const [version, setVersion] = useState(initialDoc?.version || 'v1.0')
  const [lawAsAt, setLawAsAt] = useState(initialDoc?.law_as_at || '')
  const [lastVerified, setLastVerified] = useState(initialDoc?.last_verified || '')
  const [reviewerStatus, setReviewerStatus] = useState(
    initialDoc?.reviewer_status || 'under_review'
  )

  const [body, setBody] = useState(initialDoc?.body || '')
  const [fields, setFields] = useState<TemplateField[]>(
    Array.isArray(initialDoc?.fields) ? initialDoc.fields.map((field: TemplateField) => ({ ...field })) : []
  )
  const [detailsMarkdown, setDetailsMarkdown] = useState(initialDoc?.details_markdown || '')
  const [showBodyPreview, setShowBodyPreview] = useState(false)
  const [showDetailsPreview, setShowDetailsPreview] = useState(false)

  const [seoTitle, setSeoTitle] = useState(initialDoc?.seo_title || '')
  const [seoDescription, setSeoDescription] = useState(
    initialDoc?.seo_description || initialDoc?.description || ''
  )
  const [quickAnswer, setQuickAnswer] = useState(initialDoc?.quick_answer || '')
  const [tagsText, setTagsText] = useState(
    Array.isArray(initialDoc?.tags) ? initialDoc.tags.join(', ') : ''
  )
  const [faqs, setFaqs] = useState<Array<{ question: string; answer: string }>>(
    Array.isArray(initialDoc?.faqs) ? initialDoc.faqs : []
  )

  const [saving, setSaving] = useState(false)

  const handleSave = async (targetStatus?: string) => {
    if (!title.trim() || !slug.trim()) {
      showToast('Title and Slug are required', 'error')
      return
    }
    if (invalidFieldIds.length > 0 || duplicateFieldIds.length > 0) {
      showToast('Fix invalid or duplicate generator field IDs before saving', 'error')
      return
    }
    setSaving(true)
    try {
      const nextStatus = targetStatus || status
      const payload: Record<string, any> = {
        title: title.trim(),
        slug: slug.trim(),
        doc_type: docType,
        category: docType === 'set' ? 'document_sets' : category,
        status: nextStatus,
        set_slug: parentSetSlug.trim() || null,
        step_number: stepNumber ? Number(stepNumber) : null,
        governing_section: governingSection.trim(),
        who_signs: whoSigns.trim() || null,
        when_filed: whenFiled.trim() || null,
        version: version.trim() || 'v1.0',
        law_as_at: lawAsAt.trim() || null,
        last_verified: lastVerified.trim() || null,
        reviewer_status: reviewerStatus,
        body,
        fields,
        details_markdown: detailsMarkdown,
        seo_title: seoTitle.trim() || null,
        seo_description: seoDescription.trim() || null,
        quick_answer: quickAnswer.trim(),
        tags: tagsText
          .split(',')
          .map((t: string) => t.trim())
          .filter(Boolean),
        faqs: faqs.filter((f) => f.question.trim() && f.answer.trim()),
      }

      const url = isNew
        ? '/api/admin/documents'
        : `/api/admin/documents/${encodeURIComponent(initialDoc.slug || initialDoc.id)}`
      const method = isNew ? 'POST' : 'PATCH'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to save document')

      showToast(
        isNew ? 'Document created' : `Saved ${nextStatus === 'published' ? '& published' : 'draft'}`,
        'success'
      )
      onSaved()
      onClose()
    } catch (err: any) {
      showToast(err.message || 'Save failed', 'error')
    } finally {
      setSaving(false)
    }
  }

  const addField = () => setFields(current => [...current, {
    id: '', label: '', type: 'text', required: false, placeholder: '', help_text: '', options: [], pattern: '',
  }])

  const updateField = (index: number, patch: Partial<TemplateField>) => {
    setFields(current => current.map((field, i) => i === index ? { ...field, ...patch } : field))
  }

  const removeField = (index: number) => setFields(current => current.filter((_, i) => i !== index))

  const invalidFieldIds = fields.filter(field => !/^[A-Za-z0-9_]+$/.test(field.id.trim()))
  const duplicateFieldIds = fields.filter((field, index) =>
    field.id.trim() && fields.findIndex(other => other.id.trim().toLowerCase() === field.id.trim().toLowerCase()) !== index
  )
  const missingBodyTokens = fields.filter(field =>
    field.id.trim() && !new RegExp(`{{\\s*${field.id.trim()}\\s*}}`, 'i').test(body)
  )

  const handleDelete = async () => {
    if (isNew) return
    if (!confirm(`Delete draft '${slug}'? (Published documents must be archived first.)`)) return
    setSaving(true)
    try {
      const res = await fetch(`/api/admin/documents/${encodeURIComponent(initialDoc.slug || initialDoc.id)}`, {
        method: 'DELETE',
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Delete failed')
      showToast('Document deleted', 'success')
      onSaved()
      onClose()
    } catch (err: any) {
      showToast(err.message || 'Delete failed', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-foreground">
              {isNew ? 'Create New Document' : `Edit Document: ${initialDoc.title || initialDoc.name}`}
            </h3>
            <p className="text-xs text-muted-foreground">
              Edit draft Markdown, filing details Markdown, FAQs, SEO &amp; AI Quick Answer.
            </p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-xs">
          {/* Core Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-semibold block mb-1">Document Title *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">URL Slug *</label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={docType === 'set'}
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {TOPIC_CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-semibold block mb-1">Type</label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="template">Single Document</option>
                  <option value="set">Document Set (Parent)</option>
                  <option value="spoke">Set Child Document</option>
                  <option value="generator">Generator Document</option>
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>
          </div>

          {/* Set Membership & Dates */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="font-semibold block mb-1">Set Slug (optional)</label>
              <input
                type="text"
                placeholder="director-appointment-set"
                value={parentSetSlug}
                onChange={(e) => setParentSetSlug(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Step #</label>
              <input
                type="number"
                value={stepNumber}
                onChange={(e) => setStepNumber(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Version</label>
              <input
                type="text"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Reviewer Status</label>
              <select
                value={reviewerStatus}
                onChange={(e) => setReviewerStatus(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="under_review">Under Review</option>
                <option value="signed_off">Signed Off</option>
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Law as at (YYYY-MM-DD)</label>
              <input
                type="text"
                placeholder="2026-12-05"
                value={lawAsAt}
                onChange={(e) => setLawAsAt(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Last Verified (YYYY-MM-DD)</label>
              <input
                type="text"
                placeholder="2026-12-05"
                value={lastVerified}
                onChange={(e) => setLastVerified(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Who Signs</label>
              <input
                type="text"
                value={whoSigns}
                onChange={(e) => setWhoSigns(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">When Filed</label>
              <input
                type="text"
                value={whenFiled}
                onChange={(e) => setWhenFiled(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold block mb-1">Governing Section / Provision</label>
            <input
              type="text"
              value={governingSection}
              onChange={(e) => setGoverningSection(e.target.value)}
              className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          {/* Generator field definitions */}
          <section className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/60 p-4 dark:border-blue-900 dark:bg-blue-950/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-bold text-sm text-foreground">Generator fields ({fields.length})</h4>
                <p className="text-[11px] text-muted-foreground">These fields power the public form. Use the same ID in the draft as <code>{'{{FIELD_ID}}'}</code>.</p>
              </div>
              <button type="button" onClick={addField} className="inline-flex items-center gap-1 rounded-lg bg-[#0B132B] px-3 py-2 text-xs font-bold text-[#D4AF37]"><Plus className="size-3.5" /> Add field</button>
            </div>
            {invalidFieldIds.length > 0 && <p role="alert" className="text-xs font-semibold text-red-700">Every field needs an ID containing only letters, numbers, and underscores.</p>}
            {duplicateFieldIds.length > 0 && <p role="alert" className="text-xs font-semibold text-red-700">Field IDs must be unique; duplicate: {duplicateFieldIds.map(field => field.id).join(', ')}.</p>}
            {missingBodyTokens.length > 0 && <p className="text-xs text-amber-800 dark:text-amber-300">Draft body does not contain a matching placeholder for: {missingBodyTokens.map(field => field.id || '(unnamed)').join(', ')}. Add the token or remove the unused field.</p>}
            {fields.length === 0 && <p className="rounded-lg border border-dashed border-blue-300 p-4 text-center text-xs text-muted-foreground">No fill-in fields configured. Add fields to enable the interactive public generator.</p>}
            <div className="space-y-3">
              {fields.map((field, index) => (
                <div key={`${field.id}-${index}`} className="rounded-xl border border-border bg-background p-3 space-y-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1.2fr_140px_auto] sm:items-end">
                    <div><label className="mb-1 block font-semibold">Field ID</label><input value={field.id} onChange={e => updateField(index, { id: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_') })} placeholder="COMPANY_NAME" className="w-full rounded-lg border border-border bg-background p-2 font-mono text-xs" /></div>
                    <div><label className="mb-1 block font-semibold">Label</label><input value={field.label} onChange={e => updateField(index, { label: e.target.value })} placeholder="Company name" className="w-full rounded-lg border border-border bg-background p-2 text-xs" /></div>
                    <div><label className="mb-1 block font-semibold">Input type</label><select value={field.type} onChange={e => updateField(index, { type: e.target.value as TemplateField['type'] })} className="w-full rounded-lg border border-border bg-background p-2 text-xs"><option value="text">Text</option><option value="textarea">Long text</option><option value="date">Date</option><option value="select">Options</option></select></div>
                    <button type="button" onClick={() => removeField(index)} aria-label={`Remove ${field.label || 'unnamed'} field`} className="inline-flex items-center justify-center rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"><Trash2 className="size-4" /></button>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div><label className="mb-1 block font-semibold">Placeholder text</label><input value={field.placeholder || ''} onChange={e => updateField(index, { placeholder: e.target.value })} className="w-full rounded-lg border border-border bg-background p-2 text-xs" /></div>
                    <div><label className="mb-1 block font-semibold">Help text</label><input value={field.help_text || ''} onChange={e => updateField(index, { help_text: e.target.value })} className="w-full rounded-lg border border-border bg-background p-2 text-xs" /></div>
                    {field.type === 'select' && <div className="sm:col-span-2"><label className="mb-1 block font-semibold">Options (one per line)</label><textarea rows={3} value={(field.options || []).join('\n')} onChange={e => updateField(index, { options: e.target.value.split('\n').map(option => option.trim()).filter(Boolean) })} className="w-full rounded-lg border border-border bg-background p-2 text-xs" /></div>}
                    <label className="inline-flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={Boolean(field.required)} onChange={e => updateField(index, { required: e.target.checked })} /> Required to generate</label>
                    <div><label className="mb-1 block font-semibold">Validation pattern (optional)</label><input value={field.pattern || ''} onChange={e => updateField(index, { pattern: e.target.value })} placeholder="^[A-Z0-9]{21}$" className="w-full rounded-lg border border-border bg-background p-2 font-mono text-xs" /></div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 1. Document Draft Body Markdown */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-foreground">
                1. Document Draft Body (Markdown — converts to Preview, Word &amp; PDF)
              </label>
              <button
                type="button"
                onClick={() => setShowBodyPreview(!showBodyPreview)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border hover:bg-muted font-semibold"
              >
                <Eye className="w-3.5 h-3.5" />
                {showBodyPreview ? 'Edit Markdown' : 'Live Preview'}
              </button>
            </div>
            {showBodyPreview ? (
              <div
                className="p-4 rounded-xl border border-border bg-white text-slate-900 prose prose-sm max-w-none max-h-72 overflow-y-auto font-serif"
                dangerouslySetInnerHTML={{
                  __html: renderDocumentMarkdownToHtml(body, { highlightPlaceholders: true }),
                }}
              />
            ) : (
              <textarea
                rows={10}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write the legal document template with {{PLACEHOLDER_TOKENS}}..."
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs"
              />
            )}
          </div>

          {/* 2. Document Details & How to File Markdown */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-foreground">
                2. Document Details &amp; How to File (Markdown — shown below preview)
              </label>
              <button
                type="button"
                onClick={() => setShowDetailsPreview(!showDetailsPreview)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border hover:bg-muted font-semibold"
              >
                <Eye className="w-3.5 h-3.5" />
                {showDetailsPreview ? 'Edit Markdown' : 'Live Preview'}
              </button>
            </div>
            {showDetailsPreview ? (
              <div
                className="p-4 rounded-xl border border-border bg-white text-slate-900 prose prose-sm max-w-none max-h-72 overflow-y-auto"
                dangerouslySetInnerHTML={{
                  __html: renderDocumentMarkdownToHtml(detailsMarkdown, {
                    highlightPlaceholders: false,
                  }),
                }}
              />
            ) : (
              <textarea
                rows={8}
                value={detailsMarkdown}
                onChange={(e) => setDetailsMarkdown(e.target.value)}
                placeholder="## How to File / Stamp Duty / Checklist..."
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs"
              />
            )}
          </div>

          {/* SEO & AI SEO */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border">
            <div>
              <label className="font-semibold block mb-1">SEO Title</label>
              <input
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Tags (comma separated)</label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-semibold block mb-1">Meta Description</label>
              <textarea
                rows={2}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-semibold block mb-1">Quick Answer / AI SEO Summary</label>
              <textarea
                rows={2}
                value={quickAnswer}
                onChange={(e) => setQuickAnswer(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* FAQs */}
          <div className="space-y-2 pt-2 border-t border-border">
            <div className="flex items-center justify-between">
              <label className="font-bold text-foreground">FAQs ({faqs.length})</label>
              <button
                type="button"
                onClick={() => setFaqs([...faqs, { question: '', answer: '' }])}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border hover:bg-muted font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add FAQ
              </button>
            </div>
            {faqs.map((f, idx) => (
              <div key={idx} className="p-3 rounded-lg border border-border space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Question"
                    value={f.question}
                    onChange={(e) => {
                      const next = [...faqs]
                      next[idx] = { ...next[idx], question: e.target.value }
                      setFaqs(next)
                    }}
                    className="flex-1 p-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setFaqs(faqs.filter((_, i) => i !== idx))}
                    className="text-red-500 hover:text-red-600 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  placeholder="Answer"
                  value={f.answer}
                  onChange={(e) => {
                    const next = [...faqs]
                    next[idx] = { ...next[idx], answer: e.target.value }
                    setFaqs(next)
                  }}
                  className="w-full p-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
          <div>
            {!isNew && status !== 'published' && (
              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="px-3 py-2 rounded-lg border border-red-300 text-red-600 hover:bg-red-50 text-xs font-semibold"
              >
                Delete Draft
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-border hover:bg-muted text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('draft')}
              className="px-4 py-2 rounded-lg border border-border hover:bg-muted text-xs font-semibold"
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('published')}
              className="px-4 py-2 rounded-lg bg-[#0B132B] hover:bg-slate-800 text-[#D4AF37] text-xs font-bold inline-flex items-center gap-1.5"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save &amp; Publish
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
