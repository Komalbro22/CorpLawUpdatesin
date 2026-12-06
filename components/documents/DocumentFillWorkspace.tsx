'use client'

import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Download, FileText, Loader2 } from 'lucide-react'

interface Field {
  id: string
  label: string
  type: 'text' | 'textarea' | 'date' | 'select'
  placeholder?: string
  required: boolean
  help_text?: string
  options?: string[] | string
  pattern?: string
}

interface Props {
  slug: string
  title: string
  bodyHtml: string
  fields: Field[]
}

function getOptions(options: Field['options']): string[] {
  if (Array.isArray(options)) return options
  return typeof options === 'string'
    ? options.split(/\s{2,}|\|/).map(item => item.trim()).filter(Boolean)
    : []
}

function getDocumentValues(slug: string, values: Record<string, string>) {
  const resolved = { ...values }
  if (resolved.CERTIFIER_DESIGNATION) {
    resolved.CERTIFIER_ID_LABEL = resolved.CERTIFIER_DESIGNATION === 'Director' ? 'DIN' : 'Membership No.'
  }
  if (['board-resolution-dividend', 'board-resolution-for-dividend-declaration'].includes(slug)) {
    const interim = /interim/i.test(resolved.DIVIDEND_TYPE || '')
    resolved.SECTION_NUMBER = interim ? '123(3)' : '123(1)'
    resolved.RESOLUTION_TYPE = interim ? 'declares' : 'recommends for approval of shareholders'
  }
  return resolved
}

export default function DocumentFillWorkspace({ slug, title, bodyHtml, fields }: Props) {
  const [values, setValues] = useState<Record<string, string>>({ CERTIFIER_DESIGNATION: 'Company Secretary' })
  const [pending, setPending] = useState<'docx' | 'pdf' | null>(null)
  const [error, setError] = useState('')
  const previewRef = useRef<HTMLElement>(null)
  const effectiveValues = useMemo(() => getDocumentValues(slug, values), [slug, values])

  const visibleFields = useMemo(
    () => fields.filter(field => !(['board-resolution-dividend', 'board-resolution-for-dividend-declaration'].includes(slug) && ['SECTION_NUMBER', 'RESOLUTION_TYPE'].includes(field.id))),
    [fields, slug]
  )

  useLayoutEffect(() => {
    const preview = previewRef.current
    if (!preview) return
    preview.querySelectorAll<HTMLElement>('[data-placeholder]').forEach(token => {
      const key = token.dataset.placeholder?.trim().replace(/\*/g, '_').replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').toUpperCase() || ''
      const value = effectiveValues[key]?.trim()
      token.textContent = value || `[${key.replace(/_/g, ' ')}]`
      token.classList.toggle('document-field-filled', Boolean(value))
    })
  }, [effectiveValues, slug])

  const missingRequired = visibleFields.filter(field => field.required && !values[field.id]?.trim())

  async function download(format: 'docx' | 'pdf') {
    setError('')
    if (missingRequired.length) {
      setError(`Complete the required fields: ${missingRequired.slice(0, 4).map(field => field.label).join(', ')}${missingRequired.length > 4 ? ', and others' : ''}.`)
      document.getElementById(`field-${missingRequired[0].id}`)?.focus()
      return
    }
    const invalidPattern = visibleFields.find(field => {
      const value = values[field.id]?.trim()
      if (!field.pattern || !value) return false
      try { return !new RegExp(field.pattern).test(value) } catch { return false }
    })
    if (invalidPattern) {
      setError(`Check the format for ${invalidPattern.label}. ${invalidPattern.help_text || ''}`.trim())
      document.getElementById(`field-${invalidPattern.id}`)?.focus()
      return
    }

    setPending(format)
    try {
      const response = await fetch(`/api/documents/${encodeURIComponent(slug)}/download?format=${format}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ values: effectiveValues }),
      })
      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.error || 'Could not prepare the document. Please check your entries and retry.')
      }
      const blob = await response.blob()
      const href = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = href
      anchor.download = `${slug}.${format}`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(href)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not prepare the document.')
    } finally {
      setPending(null)
    }
  }

  return (
    <section id="personalise-draft" className="document-fill-workspace" aria-labelledby="document-fill-heading">
      <div className="document-fill-heading">
        <span className="document-fill-step">PERSONALISE YOUR DOCUMENT</span>
        <h2 id="document-fill-heading">Enter the details for {title}</h2>
        <p>Fields marked required must be completed. Your entries stay in this browser session and are sent only to generate the Word or PDF file.</p>
      </div>

      <div className="document-fill-workspace-grid">
        <div className="document-fill-editor-panel">
          <div className="document-fill-panel-heading">
            <h3>Document details</h3>
            <span>{visibleFields.filter(field => values[field.id]?.trim()).length} of {visibleFields.length} filled</span>
          </div>
          <div className="document-fill-form" role="group" aria-label={`${title} details`}>
            {visibleFields.map(field => (
              <label key={field.id} className={`document-fill-field ${field.type === 'textarea' ? 'document-fill-field-wide' : ''}`} htmlFor={`field-${field.id}`}>
            <span>{field.label}{field.required && <span aria-hidden="true" className="document-fill-required"> *</span>}</span>
            {field.type === 'textarea' ? (
              <textarea
                id={`field-${field.id}`}
                required={field.required}
                placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}`}
                value={values[field.id] || ''}
                onChange={event => setValues(current => ({ ...current, [field.id]: event.target.value }))}
                rows={3}
              />
            ) : field.type === 'select' ? (
              <select
                id={`field-${field.id}`}
                required={field.required}
                value={values[field.id] || ''}
                onChange={event => setValues(current => ({ ...current, [field.id]: event.target.value }))}
              >
                <option value="">Choose {field.label.toLowerCase()}</option>
                {getOptions(field.options).map(option => <option key={option} value={option}>{option}</option>)}
              </select>
            ) : (
              <input
                id={`field-${field.id}`}
                type={field.type === 'date' ? 'date' : 'text'}
                required={field.required}
                pattern={field.pattern}
                placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}`}
                value={values[field.id] || ''}
                onChange={event => setValues(current => ({ ...current, [field.id]: event.target.value }))}
              />
            )}
            {field.help_text && <small>{field.help_text}</small>}
              </label>
            ))}
          </div>
          <div className="document-fill-actions">
            <span>{missingRequired.length ? `${missingRequired.length} required ${missingRequired.length === 1 ? 'field' : 'fields'} left` : 'Required details complete'}</span>
            <div>
              <button type="button" onClick={() => download('docx')} disabled={Boolean(pending)}>
                {pending === 'docx' ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />} Download Word
              </button>
              <button type="button" onClick={() => download('pdf')} disabled={Boolean(pending)}>
                {pending === 'pdf' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} Download PDF
              </button>
            </div>
          </div>
          {error && <p className="document-fill-error" role="alert">{error}</p>}
          <p className="document-fill-privacy">Your entries stay in this browser session. They are sent only when you download the document.</p>
        </div>

        <div className="document-fill-preview-wrap">
          <div className="document-fill-preview-head">
            <div><span className="document-fill-preview-kicker">LIVE PREVIEW</span><h3>Legal document format</h3></div>
            <span className="document-fill-page-badge">A4 · PORTRAIT</span>
          </div>
          <div className="document-fill-preview-viewport">
            <article ref={previewRef} className="document-preview-paper document-fill-preview" aria-label={`${title} live A4 document preview`}>
              <div className="document-preview-content prose prose-sm max-w-none font-serif" dangerouslySetInnerHTML={{ __html: bodyHtml }} />
            </article>
          </div>
        </div>
      </div>
    </section>
  )
}
