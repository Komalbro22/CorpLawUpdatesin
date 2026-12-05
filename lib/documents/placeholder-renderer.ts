import { markdownToHtml } from '@/lib/markdown'
import { sanitizeHtml } from '@/lib/sanitize'
import { htmlToPlainFormatText } from '@/lib/doc-generator/unified-document-compiler'

const PLACEHOLDER_REGEX = /\{\{([A-Za-z0-9_* -]+)\}\}/g

export interface ProtectedText {
  text: string
  tokens: string[]
}

/**
 * Normalizes any corrupted `*` inside {{TOKEN*NAME}} back to `_` and replaces
 * {{...}} tokens with safe ASCII sentinels before Markdown parsing so CommonMark
 * never interprets underscores inside placeholders as <em> italics.
 */
export function protectPlaceholders(raw: string): ProtectedText {
  const tokens: string[] = []
  let text = String(raw || '').replace(PLACEHOLDER_REGEX, (_match, inner) => {
    const normalized = String(inner).trim().replace(/\*/g, '_')
    const idx = tokens.length
    tokens.push(`{{${normalized}}}`)
    return `@@DOCPH${idx}@@`
  })
  // Protect blank fill-in lines like [____________________] or ____ from Markdown <hr>/<em> parsing
  text = text.replace(/\[_{2,}\]|_{3,}/g, (match) => {
    const idx = tokens.length
    tokens.push(match)
    return `@@DOCPH${idx}@@`
  })
  return { text, tokens }
}

/**
 * Restores protected placeholders from sentinel tokens.
 * When `highlight` is true, renders styled fillable-token badges for HTML preview.
 */
export function restorePlaceholders(
  rendered: string,
  tokens: string[],
  highlight: boolean = false
): string {
  return rendered.replace(/@@DOCPH(\d+)@@/g, (_m, idxStr) => {
    const rawToken = tokens[Number(idxStr)] || '{{FIELD}}'
    if (!highlight || !rawToken.startsWith('{{')) return rawToken
    const name = rawToken.slice(2, -2)
    const label = name.replace(/_/g, ' ')
    const safeName = name.replace(/"/g, '&quot;')
    return `<span class="inline-block rounded bg-amber-100/90 dark:bg-amber-900/40 border border-amber-300 dark:border-amber-700 px-1.5 py-0.5 font-mono text-[0.85em] font-semibold text-amber-950 dark:text-amber-200" data-placeholder="${safeName}">[${label}]</span>`
  })
}

/**
 * Shared HTML renderer for public A4 preview, admin preview, and image export.
 * Protects multi-underscore {{PLACEHOLDER_TOKENS}} from Markdown italic corruption.
 */
export function renderDocumentMarkdownToHtml(
  raw: string,
  options: { highlightPlaceholders?: boolean } = {}
): string {
  if (!raw || !raw.trim()) return ''
  const { text, tokens } = protectPlaceholders(raw)
  const isHtml = /<[a-z][\s\S]*>/i.test(text)
  const html = isHtml ? sanitizeHtml(text) : sanitizeHtml(markdownToHtml(text))
  return restorePlaceholders(html, tokens, Boolean(options.highlightPlaceholders))
}

/**
 * Shared plain-text renderer for PDF, DOCX, and Copy Format.
 * Strips Markdown/HTML formatting while keeping {{PLACEHOLDER_TOKENS}} intact.
 */
export function renderDocumentToPlainText(raw: string): string {
  if (!raw || !raw.trim()) return ''
  const { text, tokens } = protectPlaceholders(raw)
  const isHtml = /<[a-z][\s\S]*>/i.test(text)
  const plain = isHtml
    ? htmlToPlainFormatText(text)
    : htmlToPlainFormatText(markdownToHtml(text))
  return restorePlaceholders(plain, tokens, false)
}
