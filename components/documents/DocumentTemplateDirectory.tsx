'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, FileText, Search } from 'lucide-react'

interface DocumentTemplate {
  id: string
  name: string
  slug: string
  description: string
  category: string
  source?: string | null
  is_free?: boolean
  usage_count?: number
  tags?: string[]
}

const filters = [
  { id: 'all', label: 'All templates' },
  { id: 'board', label: 'Board resolutions' },
  { id: 'contracts', label: 'Contracts & deeds' },
  { id: 'company', label: 'Company drafts' },
  { id: 'appointments', label: 'Appointments & MCA' },
  { id: 'banking', label: 'Banking & notices' },
  { id: 'property', label: 'Property' },
  { id: 'meetings', label: 'Shareholder meetings' },
]

function matchesFilter(category: string, filter: string) {
  switch (filter) {
    case 'board': return category === 'board_resolution'
    case 'contracts': return ['agreements', 'commercial_contracts'].includes(category)
    case 'company': return category === 'company_drafts'
    case 'appointments': return ['appointments', 'director_compliance', 'mca_forms'].includes(category)
    case 'banking': return ['banking_finance', 'notices'].includes(category)
    case 'property': return category === 'real_estate'
    case 'meetings': return category === 'shareholders_meeting'
    default: return true
  }
}

function categoryLabel(category: string) {
  return category.replace(/_/g, ' ')
}

export default function DocumentTemplateDirectory({ templates }: { templates: DocumentTemplate[] }) {
  const [activeFilter, setActiveFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [showAll, setShowAll] = useState(false)

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return templates.filter((template) => {
      if (!matchesFilter(template.category, activeFilter)) return false
      if (!term) return true
      return `${template.name} ${template.description} ${template.category} ${template.source || ''} ${template.tags?.join(' ') || ''}`.toLowerCase().includes(term)
    })
  }, [activeFilter, query, templates])

  const featured = activeFilter === 'all' && !query.trim() && !showAll
  const visibleTemplates = featured ? filtered.slice(0, 12) : filtered

  return (
    <section id="document-template-directory" className="document-template-directory scroll-mt-24" aria-labelledby="document-directory-heading">
      <div className="document-directory-heading">
        <div>
          <p className="document-kicker">STATUTORY TEMPLATE DIRECTORY</p>
          <h2 id="document-directory-heading">Find the right draft</h2>
          <p>Browse {templates.length}+ templates by document type, or search by form, section, or task.</p>
        </div>
        <span className="document-directory-count"><FileText size={15} /> {filtered.length} templates</span>
      </div>

      <label className="document-directory-search">
        <Search size={18} aria-hidden="true" />
        <span className="sr-only">Search document templates</span>
        <input
          type="search"
          value={query}
          onChange={(event) => { setQuery(event.target.value); setShowAll(true) }}
          placeholder="Search Form SH-4, board resolution, agreement…"
        />
      </label>

      <div className="document-directory-tabs" role="tablist" aria-label="Filter templates by category">
        {filters.map((filter) => {
          const count = filter.id === 'all'
            ? templates.length
            : templates.filter((template) => matchesFilter(template.category, filter.id)).length
          return (
            <button
              key={filter.id}
              type="button"
              role="tab"
              aria-selected={activeFilter === filter.id}
              className={activeFilter === filter.id ? 'document-directory-tab is-active' : 'document-directory-tab'}
              onClick={() => { setActiveFilter(filter.id); setShowAll(filter.id !== 'all') }}
            >
              {filter.label} <span>{count}</span>
            </button>
          )
        })}
      </div>

      {visibleTemplates.length ? (
        <div className="document-template-grid">
          {visibleTemplates.map((template) => (
            <Link key={template.slug} href={`/documents/${template.slug}`} className="document-template-card">
              <div className="document-template-card-top">
                <span className="document-template-category">{categoryLabel(template.category)}</span>
                {template.is_free && <span className="document-template-free">FREE</span>}
              </div>
              <h3>{template.name}</h3>
              <p>{template.description}</p>
              <div className="document-template-card-bottom">
                <span>{template.source || 'Companies Act, 2013'}</span>
                <span className="document-template-action">Draft <ArrowRight size={14} /></span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="document-directory-empty">No templates match that search. Try a form number, category, or section.</div>
      )}

      {featured && filtered.length > visibleTemplates.length && (
        <button type="button" className="document-directory-more" onClick={() => setShowAll(true)}>
          Browse all {templates.length} templates <ArrowRight size={15} />
        </button>
      )}
    </section>
  )
}
