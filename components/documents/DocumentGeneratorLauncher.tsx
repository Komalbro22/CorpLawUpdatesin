'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import { Check, FileText, Loader2, ShieldAlert, Sparkles } from 'lucide-react'

interface GeneratorField {
  id: string
  label: string
  type: 'text' | 'textarea' | 'date' | 'select'
  placeholder?: string
  required: boolean
  help_text?: string
  options?: string[]
  pattern?: string
}

interface GeneratorTemplate {
  id: string
  name: string
  slug: string
  description: string
  category: string
  template_content: string
  fields: GeneratorField[]
  regulation_reference: string
  source: string
  last_verified: string
  ai_system_prompt: string
}

const InteractiveDocumentGenerator = dynamic(
  () => import('@/app/documents/[slug]/DocumentGeneratorClient'),
  {
    ssr: false,
    loading: () => <div className="document-ai-launcher-loading"><Loader2 size={17} className="animate-spin" /> Preparing your document workspace…</div>,
  }
)

export default function DocumentGeneratorLauncher({
  template,
}: {
  template: GeneratorTemplate
}) {
  const [understood, setUnderstood] = useState(false)
  const [opened, setOpened] = useState(false)

  return (
    <section id="personalise-draft" className="document-ai-launcher">
      <div className="document-ai-launcher-intro">
        <span className="document-ai-launcher-icon"><Sparkles size={20} aria-hidden="true" /></span>
        <div>
          <p className="document-ai-launcher-kicker">AI DOCUMENT WORKSPACE</p>
          <h2>Make this draft fit your situation</h2>
          <p>Fill in the highlighted fields, describe edits in plain language, and review the updated draft before downloading.</p>
          <div className="document-ai-launcher-features">
            <span><FileText size={14} /> Edit names, roles and details</span>
            <span><Sparkles size={14} /> Add, change or remove clauses</span>
            <span><Check size={14} /> Review before export</span>
          </div>
        </div>
      </div>

      {!opened ? (
        <div className="document-ai-launcher-consent">
          <div className="document-ai-data-note">
            <ShieldAlert size={17} aria-hidden="true" />
            <p>AI drafting sends the details and instructions you submit to Gemini. Generated drafts and edits are saved by CorpLawUpdates for your document session. Avoid entering confidential information unless you are authorised to share it.</p>
          </div>
          <label className="document-ai-consent-check">
            <input type="checkbox" checked={understood} onChange={event => setUnderstood(event.target.checked)} />
            <span>I understand how the drafting details are processed.</span>
          </label>
          <button type="button" onClick={() => setOpened(true)} disabled={!understood} className="document-ai-launcher-button">
            <Sparkles size={16} aria-hidden="true" /> Open AI editor
          </button>
        </div>
      ) : (
        <InteractiveDocumentGenerator
          slugOverride={template.slug}
          initialTemplate={template}
          heroTitle={template.name}
          heroIntro={template.description}
          embeddedInShell
        />
      )}
    </section>
  )
}
