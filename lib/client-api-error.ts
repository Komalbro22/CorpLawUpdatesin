/**
 * Shared client-side helper to safely extract a human-readable error message
 * from API JSON responses regardless of whether the server returns
 * `{ error: string }`, `{ error: { code, message, details } }`, or `{ message: string }`.
 */
export function extractApiErrorMessage(data: unknown, fallback = 'Request failed'): string {
  if (!data || typeof data !== 'object') return fallback
  const d = data as Record<string, unknown>

  if (typeof d.error === 'string' && d.error.trim()) {
    return d.error
  }
  if (d.error && typeof d.error === 'object') {
    const errObj = d.error as Record<string, unknown>
    if (typeof errObj.message === 'string' && errObj.message.trim()) {
      return errObj.message
    }
  }
  if (typeof d.message === 'string' && d.message.trim()) {
    return d.message
  }
  return fallback
}

export async function parseApiError(res: Response, fallback = 'Request failed'): Promise<string> {
  try {
    const data = await res.json()
    return extractApiErrorMessage(data, `${fallback} (${res.status})`)
  } catch {
    return `${fallback} (${res.status})`
  }
}
