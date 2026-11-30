export type CanonicalFeedbackStatus = 'pending' | 'reviewed' | 'resolved'

const STATUS_ALIASES: Record<string, CanonicalFeedbackStatus> = {
  pending: 'pending',
  unprocessed: 'pending',
  reviewed: 'reviewed',
  processed: 'reviewed',
  resolved: 'resolved',
}

/**
 * Normalizes feedback status (including Agent API aliases `unprocessed` -> `pending`,
 * `processed` -> `reviewed`). Returns null if unrecognized.
 */
export function normalizeFeedbackStatus(raw: unknown): CanonicalFeedbackStatus | null {
  if (typeof raw !== 'string') return null
  return STATUS_ALIASES[raw.trim().toLowerCase()] ?? null
}

/**
 * Separates user-facing feedback tags from internal `note:...` tags
 * so internal editorial notes never leak into public tag pills.
 */
export function formatFeedbackItem<T extends { tags?: unknown; admin_note?: string | null; status?: string }>(
  item: T
): T & { tags: string[]; note: string | null; status: CanonicalFeedbackStatus } {
  const rawTags = Array.isArray(item.tags) ? item.tags.filter((t): t is string => typeof t === 'string') : []
  const noteTag = rawTags.find(t => t.startsWith('note:'))
  const cleanTags = rawTags.filter(t => !t.startsWith('note:'))
  const note =
    item.admin_note !== undefined && item.admin_note !== null
      ? item.admin_note
      : noteTag
      ? noteTag.slice(5)
      : null

  return {
    ...item,
    tags: cleanTags,
    note,
    status: normalizeFeedbackStatus(item.status) ?? 'pending',
  }
}

/**
 * Normalizes a submitted context_url to a safe relative path on corplawupdates.in.
 */
export function sanitizeContextUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim()
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed
  }
  try {
    const parsed = new URL(trimmed)
    const host = parsed.hostname.toLowerCase()
    if (host === 'corplawupdates.in' || host === 'www.corplawupdates.in') {
      return `${parsed.pathname}${parsed.search}` || '/'
    }
  } catch {
    // Fallback below
  }
  return '/'
}
