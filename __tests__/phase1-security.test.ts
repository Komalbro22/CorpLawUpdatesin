/**
 * Phase 1 Security Hardening Regression Suite
 * Covers:
 * - proxy.ts RBAC & Bearer bypass prevention, x-api-key support, CSRF fail-closed & /api/notifications/send coverage
 * - lib/csrf.ts fail-closed missing Origin/Referer & removal of *.vercel.app wildcard
 * - lib/sanitize.ts stripping dangerous tags/data: URIs while preserving inline style="..." attributes
 * - lib/security-utils.ts magic-byte validation, path traversal guard, PostgREST sanitization, CSV escaping, SSRF IP blocking
 * - API-key hard limits & RBAC enforcement in route handlers
 */

process.env.ADMIN_PASSWORD = 'test-admin-password-1234'
process.env.ADMIN_SECRET_SALT = 'test-salt-abcdef'
process.env.NEXT_PUBLIC_SITE_URL = 'https://www.corplawupdates.in'

jest.mock('../lib/supabase-server', () => ({
  supabaseAdmin: {
    from: jest.fn(),
    storage: { from: jest.fn() },
  },
}))

jest.mock('../lib/redis-cache', () => ({
  redis: null,
  getCached: jest.fn().mockResolvedValue(null),
  setCached: jest.fn().mockResolvedValue(undefined),
  invalidateCache: jest.fn().mockResolvedValue(undefined),
}))

jest.mock('../lib/content-revalidation', () => ({
  revalidateArticleMutation: jest.fn(),
  revalidateGlossaryMutation: jest.fn(),
  revalidateComplianceMutation: jest.fn(),
}))

jest.mock('../lib/indexnow', () => ({
  submitArticleToIndexNow: jest.fn().mockResolvedValue(true),
}))

jest.mock('../lib/google-indexing', () => ({
  submitArticleToGoogleIndexing: jest.fn().mockResolvedValue({ success: true }),
}))

let mockCookiesStore: Record<string, string> = {}

jest.mock('next/headers', () => ({
  cookies: jest.fn(async () => ({
    get: (name: string) =>
      mockCookiesStore[name] ? { name, value: mockCookiesStore[name] } : undefined,
  })),
}))

import { NextRequest } from 'next/server'
import { proxy } from '../proxy'
import { validateCsrf } from '../lib/csrf'
import { sanitizeHtml, sanitizeNewsletterHtml } from '../lib/sanitize'
import { buildNewsletterTemplateHtml } from '../lib/newsletter'
import {
  detectImageMagicBytes,
  isPdfBuffer,
  isDocxZipBuffer,
  isSafeStoragePath,
  sanitizePostgrestFilter,
  sanitizeCsvCell,
  isPrivateOrReservedIp,
} from '../lib/security-utils'
import { createAdminSessionToken } from '../lib/utils'
import { hashApiKey } from '../lib/api-key-auth'
import { supabaseAdmin } from '../lib/supabase-server'
import { POST as createArticle } from '../app/api/admin/articles/route'
import { PATCH as patchGlossary } from '../app/api/admin/glossary/[id]/route'
import { DELETE as deleteFeedback } from '../app/api/admin/feedback/route'
import { GET as getSettings } from '../app/api/admin/settings/route'
import { POST as sendNotification } from '../app/api/notifications/send/route'
import { GET as checkLink } from '../app/api/admin/check-link/route'
import { renderBanner } from '../lib/banner/render'

function buildChainMock(resolved: any) {
  const chain: any = {
    select: jest.fn(() => chain),
    insert: jest.fn(() => chain),
    update: jest.fn(() => chain),
    upsert: jest.fn(() => chain),
    delete: jest.fn(() => chain),
    eq: jest.fn(() => chain),
    neq: jest.fn(() => chain),
    is: jest.fn(() => chain),
    in: jest.fn(() => chain),
    single: jest.fn().mockResolvedValue(resolved),
    maybeSingle: jest.fn().mockResolvedValue(resolved),
    then: (resolve: (val: any) => void) => Promise.resolve(resolved).then(resolve),
  }
  return chain
}

function makeFakeApiKeyRow(scopes: string[], name = 'muse ai') {
  const rawKey = `clu_${'a'.repeat(48)}`
  return {
    rawKey,
    row: {
      id: 'key-1',
      name,
      prefix: rawKey.slice(0, 12),
      key_hash: hashApiKey(rawKey),
      scopes,
      status: 'active',
      created_at: new Date().toISOString(),
      last_used_at: null,
      revoked_at: null,
      created_by: 'admin',
    },
  }
}

describe('Phase 1 Security: proxy.ts & CSRF', () => {
  beforeEach(() => {
    mockCookiesStore = {}
    jest.clearAllMocks()
  })

  it('blocks editor session cookie + spoofed Bearer header from reaching super-admin routes', async () => {
    const editorCookie = createAdminSessionToken('editor')
    const req = new NextRequest('https://www.corplawupdates.in/api/admin/settings', {
      method: 'POST',
      headers: {
        cookie: `admin_session=${editorCookie}`,
        authorization: 'Bearer spoofed-token-value',
        origin: 'https://www.corplawupdates.in',
      },
    })
    const res = await proxy(req)
    expect(res.status).toBe(403)
  })

  it('enforces CSRF when both session cookie and Bearer header are present without Origin/Referer', async () => {
    const adminCookie = createAdminSessionToken('admin')
    const req = new NextRequest('https://www.corplawupdates.in/api/admin/articles', {
      method: 'POST',
      headers: {
        cookie: `admin_session=${adminCookie}`,
        authorization: 'Bearer spoofed-token-value',
      },
    })
    const res = await proxy(req)
    expect(res.status).toBe(403)
  })

  it('allows pure x-api-key requests (no session cookie) through proxy.ts', async () => {
    const req = new NextRequest('https://www.corplawupdates.in/api/admin/whoami', {
      headers: {
        'x-api-key': 'clk_0123456789abcdef0123456789abcdef',
      },
    })
    const res = await proxy(req)
    expect(res.status).not.toBe(401)
    expect(res.status).not.toBe(403)
  })

  it('blocks unauthenticated and editor requests to /api/notifications/send in proxy.ts', async () => {
    const unauthReq = new NextRequest('https://www.corplawupdates.in/api/notifications/send', {
      method: 'POST',
      headers: { origin: 'https://www.corplawupdates.in' },
    })
    const unauthRes = await proxy(unauthReq)
    expect(unauthRes.status).toBe(401)

    const editorCookie = createAdminSessionToken('editor')
    const editorReq = new NextRequest('https://www.corplawupdates.in/api/notifications/send', {
      method: 'POST',
      headers: {
        cookie: `admin_session=${editorCookie}`,
        origin: 'https://www.corplawupdates.in',
      },
    })
    const editorRes = await proxy(editorReq)
    expect(editorRes.status).toBe(403)
  })

  it('validateCsrf fails closed on missing Origin/Referer and rejects *.vercel.app origins', () => {
    const noHeadersReq = new NextRequest('https://www.corplawupdates.in/api/admin/articles', {
      method: 'POST',
    })
    expect(validateCsrf(noHeadersReq)?.status).toBe(403)

    const vercelReq = new NextRequest('https://www.corplawupdates.in/api/admin/articles', {
      method: 'POST',
      headers: { origin: 'https://attacker-preview.vercel.app' },
    })
    expect(validateCsrf(vercelReq)?.status).toBe(403)

    const validReq = new NextRequest('https://www.corplawupdates.in/api/admin/articles', {
      method: 'POST',
      headers: { origin: 'https://www.corplawupdates.in' },
    })
    expect(validateCsrf(validReq)).toBeNull()
  })
})

describe('Phase 1 Security: HTML Sanitization preserves inline styles & strips unsafe primitives', () => {
  it('strips iframe, style tag, foreignObject, use, and data: URIs while preserving style="..." attrs', () => {
    const input = `
      <div style="background-color:#0B132B;color:#FFFFFF;padding:16px;border-left:4px solid #D4AF37;">
        <p style="font-size:15px;">Important regulatory update</p>
        <style>body { display:none; }</style>
        <iframe src="https://evil.example/embed"></iframe>
        <svg viewBox="0 0 100 100"><foreignObject><div>xss</div></foreignObject><use href="#bad"/><path d="M0 0"/></svg>
        <img src="data:image/svg+xml;base64,PHN2Zz4=" alt="bad" />
        <img src="https://www.corplawupdates.in/media/chart.png" alt="good" />
      </div>
    `
    const out = sanitizeHtml(input)
    expect(out).toContain('style="')
    expect(out).toContain('background-color:#0B132B')
    expect(out).toContain('Important regulatory update')
    expect(out).toContain('<svg')
    expect(out).toContain('<path')
    expect(out).not.toContain('<iframe')
    expect(out).not.toContain('<style')
    expect(out).not.toContain('foreignObject')
    expect(out).not.toContain('<use')
    expect(out).not.toContain('data:image/')
    expect(out).toContain('https://www.corplawupdates.in/media/chart.png')
  })

  it('sanitizeNewsletterHtml preserves broadsheet inline styles and strips scripts/iframes/data URIs', () => {
    const html = `
      <table style="background:#0B132B;color:#D4AF37;"><tr><td style="padding:12px;">Digest</td></tr></table>
      <script>alert(1)</script>
      <style>.x{color:red}</style>
      <iframe src="https://evil.example"></iframe>
      <img src="data:text/html,xss" />
    `
    const out = sanitizeNewsletterHtml(html)
    expect(out).toContain('style="background:#0B132B;color:#D4AF37"')
    expect(out).toContain('Digest')
    expect(out).not.toContain('<script')
    expect(out).not.toContain('<style')
    expect(out).not.toContain('<iframe')
    expect(out).not.toContain('data:text/html')
  })

  it('preserves full newsletter broadsheet layout, tables, and navy/gold inline styles through sanitizeNewsletterHtml', () => {
    const rawBroadsheet = buildNewsletterTemplateHtml({
      subject: 'Weekly Corporate Law & Regulatory Digest',
      previewText: 'Key MCA, SEBI & RBI updates this week',
      introMessage: 'Here is your curated regulatory briefing.',
      unsubscribeUrl: 'https://www.corplawupdates.in/api/unsubscribe?email=test@example.com&token=abc',
      articles: [
        {
          id: 'art-1',
          slug: 'mca-compliance-update',
          title: 'MCA Issues Revised Filing Thresholds',
          category: 'MCA',
          impact_level: 'High',
          summary: 'Companies must submit revised disclosures within 30 days.',
          key_change: 'Updated Form AOC-4 annexure requirements',
          published_at: '2026-11-28T06:00:00Z',
        },
      ],
      leadArticleId: 'art-1',
    })
    const sanitized = sanitizeNewsletterHtml(rawBroadsheet)
    expect(sanitized).toContain('<table')
    expect(sanitized).toContain('border-collapse:collapse')
    expect(sanitized).toContain('#0B132B')
    expect(sanitized).toContain('#D4AF37')
    expect(sanitized).toContain('MCA Issues Revised Filing Thresholds')
    expect(sanitized).not.toContain('<script')
  })
})

describe('Phase 1 Security: Security Utils (magic bytes, SSRF, paths, PostgREST, CSV)', () => {
  it('detectImageMagicBytes validates real image headers and rejects disguised SVG/HTML', () => {
    expect(detectImageMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))?.mime).toBe('image/png')
    expect(detectImageMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))?.mime).toBe('image/jpeg')
    expect(detectImageMagicBytes(Buffer.from('GIF89a......'))?.mime).toBe('image/gif')
    expect(detectImageMagicBytes(Buffer.from('RIFF\x00\x00\x00\x00WEBP'))?.mime).toBe('image/webp')
    expect(detectImageMagicBytes(Buffer.from('<svg onload=alert(1)>'))).toBeNull()
    expect(detectImageMagicBytes(Buffer.from('<html><body>hi</body></html>'))).toBeNull()
  })

  it('validates PDF and DOCX headers', () => {
    expect(isPdfBuffer(Buffer.from('%PDF-1.7\n...'))).toBe(true)
    expect(isPdfBuffer(Buffer.from('<html>not pdf</html>'))).toBe(false)
    expect(isDocxZipBuffer(Buffer.from([0x50, 0x4b, 0x03, 0x04]))).toBe(true)
    expect(isDocxZipBuffer(Buffer.from('PK\x01\x02'))).toBe(false)
  })

  it('rejects path traversal in storage paths', () => {
    expect(isSafeStoragePath('uploads/2026/banner.png')).toBe(true)
    expect(isSafeStoragePath('../secrets.txt')).toBe(false)
    expect(isSafeStoragePath('uploads/../../etc/passwd')).toBe(false)
    expect(isSafeStoragePath('/abs/path.png')).toBe(false)
    expect(isSafeStoragePath('win\\path.png')).toBe(false)
  })

  it('sanitizes PostgREST .or() filters and CSV formula cells', () => {
    expect(sanitizePostgrestFilter('mca,id.eq.1)')).toBe('mca id.eq.1')
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\t=CMD(""calc"")"')
    expect(sanitizeCsvCell('+1234')).toBe('"\t+1234"')
    expect(sanitizeCsvCell('normal@email.com')).toBe('"normal@email.com"')
  })

  it('blocks private, loopback, link-local metadata, and IPv4-mapped IPv6 ranges', () => {
    expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true)
    expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true)
    expect(isPrivateOrReservedIp('10.0.1.5')).toBe(true)
    expect(isPrivateOrReservedIp('::ffff:127.0.0.1')).toBe(true)
    expect(isPrivateOrReservedIp('::ffff:7f00:1')).toBe(true)
    expect(isPrivateOrReservedIp('fc00::1')).toBe(true)
    expect(isPrivateOrReservedIp('1.1.1.1')).toBe(false)
  })
})

describe('Phase 1 Security: Route Handler RBAC & API Key Hard Limits', () => {
  beforeEach(() => {
    mockCookiesStore = {}
    jest.clearAllMocks()
  })

  it('enforces role=["admin"] inside super-admin route handlers even if called directly', async () => {
    mockCookiesStore['admin_session'] = createAdminSessionToken('editor')
    const settingsRes = await getSettings()
    expect(settingsRes.status).toBe(403)

    const notifReq = new NextRequest('https://www.corplawupdates.in/api/notifications/send', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Test', body: 'Body', isTest: true }),
    })
    const notifRes = await sendNotification(notifReq)
    expect(notifRes.status).toBe(403)
  })

  it('strips published_at when API key lacks articles:publish, but preserves it for muse ai key with articles:publish', async () => {
    const insertedPayloads: any[] = []

    const mockApiKeyLookup = (scopes: string[]) => {
      const { rawKey, row } = makeFakeApiKeyRow(scopes)
      ;(supabaseAdmin.from as jest.Mock).mockImplementation((table: string) => {
        if (table === 'api_keys') return buildChainMock({ data: row, error: null })
        if (table === 'api_audit_logs') return buildChainMock({ data: null, error: null })
        if (table === 'updates') {
          const chain = buildChainMock({
            data: null,
            error: null,
          })
          chain.insert = jest.fn((payload: any) => {
            insertedPayloads.push(payload)
            return buildChainMock({
              data: { id: 'art-1', ...payload },
              error: null,
            })
          })
          return chain
        }
        return buildChainMock({ data: null, error: null })
      })
      return rawKey
    }

    // 1. Write-only key cannot publish via published_at
    const writeKey = mockApiKeyLookup(['articles:read', 'articles:write'])
    const reqWriteOnly = new NextRequest('https://www.corplawupdates.in/api/admin/articles', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${writeKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Write Only Attempt',
        slug: 'write-only-attempt',
        summary: 'Concise summary for regulatory update',
        category: 'MCA',
        content: '<p>Body</p>',
        published_at: '2026-11-28T00:00:00.000Z',
      }),
    })
    const res1 = await createArticle(reqWriteOnly)
    expect(res1.status).toBe(201)
    expect(insertedPayloads[0].published_at).toBeNull()

    // 2. muse ai key WITH articles:publish preserves published_at
    insertedPayloads.length = 0
    const museKey = mockApiKeyLookup(['articles:read', 'articles:write', 'articles:publish'])
    const reqMuse = new NextRequest('https://www.corplawupdates.in/api/admin/articles', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${museKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Muse Auto Publish',
        slug: 'muse-auto-publish',
        summary: 'Concise summary for muse auto publish',
        category: 'MCA',
        content: '<p>Body</p>',
        published_at: '2026-11-28T00:00:00.000Z',
      }),
    })
    const res2 = await createArticle(reqMuse)
    expect(res2.status).toBe(201)
    expect(insertedPayloads[0].published_at).toBe('2026-11-28T00:00:00.000Z')
  })

  it('prevents glossary API keys from setting is_verified=false and blocks feedback DELETE for API keys', async () => {
    const { rawKey, row } = makeFakeApiKeyRow(['glossary:write', 'feedback:write'])
    ;(supabaseAdmin.from as jest.Mock).mockImplementation((table: string) => {
      if (table === 'api_keys') return buildChainMock({ data: row, error: null })
      if (table === 'glossary') {
        return buildChainMock({
          data: { id: 'g-1', slug: 'verified-term', term: 'Verified Term', is_verified: true, extended_note: '' },
          error: null,
        })
      }
      return buildChainMock({ data: null, error: null })
    })

    const glossReq = new NextRequest('https://www.corplawupdates.in/api/admin/glossary/g-1', {
      method: 'PATCH',
      headers: {
        authorization: `Bearer ${rawKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ is_verified: false }),
    })
    const glossRes = await patchGlossary(glossReq, { params: Promise.resolve({ id: 'g-1' }) })
    expect(glossRes.status).toBe(403)

    const fbReq = new NextRequest('https://www.corplawupdates.in/api/admin/feedback?id=f-1', {
      method: 'DELETE',
      headers: { authorization: `Bearer ${rawKey}` },
    })
    const fbRes = await deleteFeedback(fbReq)
    expect(fbRes.status).toBe(403)
  })

  it('blocks internal/SSRF URLs in check-link and remote URLs in banner HTML mode', async () => {
    mockCookiesStore['admin_session'] = createAdminSessionToken('admin')
    const ssrfReq = new NextRequest('https://www.corplawupdates.in/api/admin/check-link?url=http://169.254.169.254/latest/meta-data/')
    const ssrfRes = await checkLink(ssrfReq)
    expect(ssrfRes.status).toBe(400)

    await expect(
      renderBanner({
        mode: 'html',
        code: '<div style="display:flex;"><img src="https://evil.example/ssrf.png" />{{headline}}</div>',
        alt: 'Banner SSRF regression test',
        headline: 'Test Headline',
        regulator: 'MCA',
      })
    ).rejects.toThrow('Remote URLs are forbidden in banner HTML mode.')
  })
})
