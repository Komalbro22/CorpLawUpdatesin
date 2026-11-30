import {
  normalizeFeedbackStatus,
  formatFeedbackItem,
  sanitizeContextUrl,
} from '../lib/feedback-status'

describe('Reader Feedback Workflow & Hardening', () => {
  it('normalizes canonical statuses and Agent API aliases', () => {
    expect(normalizeFeedbackStatus('pending')).toBe('pending')
    expect(normalizeFeedbackStatus('unprocessed')).toBe('pending')
    expect(normalizeFeedbackStatus('reviewed')).toBe('reviewed')
    expect(normalizeFeedbackStatus('processed')).toBe('reviewed')
    expect(normalizeFeedbackStatus('resolved')).toBe('resolved')
    expect(normalizeFeedbackStatus('RESOLVED')).toBe('resolved')
    expect(normalizeFeedbackStatus('invalid_status')).toBeNull()
    expect(normalizeFeedbackStatus(null)).toBeNull()
  })

  it('strips internal note:... tags from public tags array and surfaces note separately', () => {
    const formatted = formatFeedbackItem({
      id: '1',
      tags: ['Accurate & up to date', 'note:Fixed typo in para 3'],
      status: 'processed',
    })
    expect(formatted.tags).toEqual(['Accurate & up to date'])
    expect(formatted.note).toBe('Fixed typo in para 3')
    expect(formatted.status).toBe('reviewed')
  })

  it('sanitizes context_url to safe relative paths on corplawupdates.in', () => {
    expect(sanitizeContextUrl('/updates/esic-rules-2026')).toBe('/updates/esic-rules-2026')
    expect(sanitizeContextUrl('https://www.corplawupdates.in/tools/roc-tracker?tab=1')).toBe('/tools/roc-tracker?tab=1')
    expect(sanitizeContextUrl('https://evil.example.com/phish')).toBe('/')
    expect(sanitizeContextUrl('javascript:alert(1)')).toBe('/')
    expect(sanitizeContextUrl('//evil.com/path')).toBe('/')
  })

  it('admin feedback UI enforces one-way progression (resolved does not show Mark Reviewed)', async () => {
    const fs = await import('fs')
    const path = await import('path')
    const uiSrc = fs.readFileSync(path.join(process.cwd(), 'app/admin/feedback/page.tsx'), 'utf8')
    expect(uiSrc).toContain("item.status === 'pending'")
    expect(uiSrc).not.toContain("item.status !== 'reviewed'")
    expect(uiSrc).toContain("value=\"glossary\"")
    expect(uiSrc).toContain("value=\"document_set\"")
  })
})
