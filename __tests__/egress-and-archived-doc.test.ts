import { NextRequest } from 'next/server'

const mockNotFound = jest.fn(() => {
  const err = new Error('NEXT_NOT_FOUND')
  ;(err as any).digest = 'NEXT_NOT_FOUND'
  throw err
})

jest.mock('next/navigation', () => ({
  notFound: () => mockNotFound(),
  permanentRedirect: jest.fn(),
}))

jest.mock('@/lib/api-key-auth', () => ({
  verifyAdminOrKey: jest.fn().mockResolvedValue({
    success: true,
    auth: { type: 'admin', role: 'admin' },
  }),
  logApiAudit: jest.fn(),
  getIdempotentResponse: jest.fn(),
  storeIdempotentResponse: jest.fn(),
  getClientIp: jest.fn().mockReturnValue('127.0.0.1'),
}))

const mockListUnifiedDocuments = jest.fn().mockResolvedValue([
  {
    id: 'doc-1',
    slug: 'board-resolution-test',
    title: 'Board Resolution Test',
    doc_type: 'template',
    status: 'published',
    body: '<p>Very long body content that should not be in list responses</p>',
  },
])

const mockGetUnifiedDocument = jest.fn()

jest.mock('@/lib/unified-documents', () => ({
  listUnifiedDocuments: (...args: any[]) => mockListUnifiedDocuments(...args),
  createUnifiedDocument: jest.fn(),
  getUnifiedDocument: (...args: any[]) => mockGetUnifiedDocument(...args),
  getDocumentSlugRedirect: jest.fn().mockResolvedValue(null),
}))

const mockGetCachedDocumentTemplate = jest.fn().mockResolvedValue(null)
jest.mock('@/lib/document-template-cache', () => ({
  getCachedDocumentTemplate: (...args: any[]) => mockGetCachedDocumentTemplate(...args),
}))

const mockSelectCalls: string[] = []
jest.mock('@/lib/supabase-server', () => ({
  supabaseAdmin: {
    from: jest.fn(() => {
      const chain: any = {
        select: jest.fn((cols: string) => {
          mockSelectCalls.push(cols)
          return chain
        }),
        is: jest.fn(() => chain),
        eq: jest.fn(() => chain),
        not: jest.fn(() => chain),
        ilike: jest.fn(() => chain),
        order: jest.fn(() => chain),
        range: jest.fn().mockResolvedValue({
          data: [
            {
              id: 'art-1',
              title: 'MCA Update',
              slug: 'mca-update',
              tags: [],
            },
          ],
          count: 1,
          error: null,
        }),
        then: (resolve: any) => resolve({ count: 0, error: null }),
      }
      return chain
    }),
  },
}))

describe('Supabase Egress Fixes & Archived Document 404', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockSelectCalls.length = 0
  })

  describe('1. Storage Proxy Caching', () => {
    it('rejects disallowed buckets with 400', async () => {
      const { GET } = await import('@/app/api/storage-proxy/[bucket]/[...path]/route')
      const req = new NextRequest('http://localhost/api/storage-proxy/private-bucket/secret.pdf')
      const res = await GET(req, {
        params: Promise.resolve({ bucket: 'private-bucket', path: ['secret.pdf'] }),
      })
      expect(res.status).toBe(400)
    })

    it('rejects path traversal with 400', async () => {
      const { GET } = await import('@/app/api/storage-proxy/[bucket]/[...path]/route')
      const req = new NextRequest('http://localhost/api/storage-proxy/article-images/../secret.png')
      const res = await GET(req, {
        params: Promise.resolve({ bucket: 'article-images', path: ['..', 'secret.png'] }),
      })
      expect(res.status).toBe(400)
    })

    it('proxies allowed bucket assets with 1-year immutable Cache-Control headers', async () => {
      process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co'
      const originalFetch = global.fetch
      global.fetch = jest.fn().mockResolvedValue(
        new Response(Buffer.from('fake-pdf-bytes'), {
          status: 200,
          headers: { 'content-type': 'application/pdf' },
        })
      ) as any

      try {
        const { GET } = await import('@/app/api/storage-proxy/[bucket]/[...path]/route')
        const req = new NextRequest('http://localhost/api/storage-proxy/newsletter-pdfs/briefing.pdf')
        const res = await GET(req, {
          params: Promise.resolve({ bucket: 'newsletter-pdfs', path: ['briefing.pdf'] }),
        })

        expect(res.status).toBe(200)
        expect(res.headers.get('Cache-Control')).toBe(
          'public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable'
        )
        expect(res.headers.get('Content-Type')).toBe('application/pdf')
      } finally {
        global.fetch = originalFetch
      }
    })
  })

  describe('2. Slim Admin List APIs', () => {
    it('omits body from GET /api/admin/documents by default', async () => {
      const { GET } = await import('@/app/api/admin/documents/route')
      const req = new NextRequest('http://localhost/api/admin/documents')
      const res = await GET(req)
      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.documents).toHaveLength(1)
      expect(json.documents[0].body).toBeUndefined()
      expect(json.templates[0].body).toBeUndefined()
    })

    it('includes body in GET /api/admin/documents when include_body=true', async () => {
      const { GET } = await import('@/app/api/admin/documents/route')
      const req = new NextRequest('http://localhost/api/admin/documents?include_body=true')
      const res = await GET(req)
      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.documents[0].body).toContain('Very long body content')
    })

    it('omits content column from Supabase select in GET /api/admin/articles by default', async () => {
      const { GET } = await import('@/app/api/admin/articles/route')
      const req = new NextRequest('http://localhost/api/admin/articles')
      const res = await GET(req)
      expect(res.status).toBe(200)
      expect(mockSelectCalls[0]).not.toBe('*')
      expect(mockSelectCalls[0]).not.toContain('content')
    })
  })

  describe('3. Archived Document 404 Handling', () => {
    it('calls notFound() in document page for archived, draft, and superseded documents', async () => {
      const { default: DocumentPage } = await import('@/app/documents/[slug]/page')

      for (const status of ['archived', 'draft', 'superseded']) {
        mockGetUnifiedDocument.mockResolvedValueOnce({
          id: 'doc-arch',
          slug: 'archived-doc',
          title: 'Archived Doc',
          status,
        })

        await expect(
          DocumentPage({ params: Promise.resolve({ slug: 'archived-doc' }) })
        ).rejects.toThrow('NEXT_NOT_FOUND')
      }
      expect(mockNotFound).toHaveBeenCalledTimes(3)
    })

    it('calls notFound() in document layout metadata for archived documents', async () => {
      const { generateMetadata } = await import('@/app/documents/[slug]/layout')
      mockGetUnifiedDocument.mockResolvedValueOnce({
        id: 'doc-arch',
        slug: 'archived-doc',
        title: 'Archived Doc',
        status: 'archived',
      })

      await expect(
        generateMetadata({ params: Promise.resolve({ slug: 'archived-doc' }) })
      ).rejects.toThrow('NEXT_NOT_FOUND')
    })
  })
})
