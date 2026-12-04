/**
 * Phase A — Unified Documents API & Scopes Tests
 */
import { NextRequest } from 'next/server'
import { ALL_API_SCOPES, verifyAdminOrKey } from '@/lib/api-key-auth'
import { submitToIndexNow } from '@/lib/indexnow'
import { GET as listDocs, POST as createDoc } from '@/app/api/admin/documents/route'
import { GET as getDoc, PATCH as patchDoc, DELETE as deleteDoc } from '@/app/api/admin/documents/[id]/route'
import { POST as publishDoc } from '@/app/api/admin/documents/[id]/publish/route'
import { POST as archiveDoc } from '@/app/api/admin/documents/[id]/archive/route'
import { PATCH as patchLegalSchedule } from '@/app/api/admin/documents/legal-schedule/[id]/route'
import { GET as getDocsUsage } from '@/app/api/admin/documents/usage/route'
import { PATCH as bulkDocs } from '@/app/api/admin/documents/bulk/route'
import { GET as getDocsFeedback } from '@/app/api/admin/documents/feedback/route'
import { logApiAudit } from '@/lib/api-key-auth'
import {
  getUnifiedDocument,
  createUnifiedDocument,
  updateUnifiedDocument,
  flagAllAffectedDocumentsNeedsReverification,
} from '@/lib/unified-documents'
import { updateLegalScheduleItemInDb } from '@/lib/legal-data-schedule'
import JSZip from 'jszip'
import {
  buildDocumentFooterStamp,
  compileUnifiedDocumentDocx,
} from '@/lib/doc-generator/unified-document-compiler'

jest.mock('@/lib/supabase-server', () => ({
  supabaseAdmin: {
    from: jest.fn(() => ({
      select: jest.fn().mockReturnThis(),
      insert: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      delete: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: null, error: null }),
    })),
  },
}))

jest.mock('@/lib/api-key-auth', () => {
  const actual = jest.requireActual('@/lib/api-key-auth')
  return {
    ...actual,
    verifyAdminOrKey: jest.fn(),
    logApiAudit: jest.fn().mockResolvedValue(undefined),
    getIdempotentResponse: jest.fn().mockResolvedValue({ exists: false }),
    storeIdempotentResponse: jest.fn().mockResolvedValue(undefined),
  }
})

jest.mock('@/lib/indexnow', () => ({
  submitToIndexNow: jest.fn().mockResolvedValue(true),
}))

jest.mock('@/lib/content-revalidation', () => ({
  revalidateDocumentMutation: jest.fn(),
}))

jest.mock('@/lib/unified-documents', () => {
  const actual = jest.requireActual('@/lib/unified-documents')
  return {
    ...actual,
    listUnifiedDocuments: jest.fn().mockResolvedValue([]),
    getUnifiedDocument: jest.fn(),
    createUnifiedDocument: jest.fn(),
    updateUnifiedDocument: jest.fn(),
    flagAllAffectedDocumentsNeedsReverification: jest.fn().mockResolvedValue(12),
  }
})

jest.mock('@/lib/legal-data-schedule', () => ({
  getLegalScheduleItem: jest.fn().mockResolvedValue({
    id: 'sched-seed-1',
    code: 'DEADLINE_DIR12_FILING',
    label: 'DIR-12 Filing Window',
    data_value: { days: 30 },
  }),
  updateLegalScheduleItemInDb: jest.fn().mockResolvedValue({
    id: 'sched-seed-1',
    code: 'DEADLINE_DIR12_FILING',
    label: 'DIR-12 Filing Window',
    data_value: { days: 30 },
    source_reference: 'MCA Notification G.S.R. 123(E)',
  }),
}))

const mockVerify = verifyAdminOrKey as jest.MockedFunction<typeof verifyAdminOrKey>
const mockSubmitIndexNow = submitToIndexNow as jest.MockedFunction<typeof submitToIndexNow>
const mockGetDoc = getUnifiedDocument as jest.MockedFunction<typeof getUnifiedDocument>
const mockCreateDoc = createUnifiedDocument as jest.MockedFunction<typeof createUnifiedDocument>
const mockUpdateDoc = updateUnifiedDocument as jest.MockedFunction<typeof updateUnifiedDocument>
const mockFlagReverify = flagAllAffectedDocumentsNeedsReverification as jest.MockedFunction<
  typeof flagAllAffectedDocumentsNeedsReverification
>
const mockUpdateSchedule = updateLegalScheduleItemInDb as jest.MockedFunction<
  typeof updateLegalScheduleItemInDb
>

describe('Unified Documents API — Scopes, Security & IndexNow (Phase A)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('ALL_API_SCOPES includes documents:read, documents:write, documents:publish, documents:usage', () => {
    const scopeNames = ALL_API_SCOPES.map((s) => s.scope)
    expect(scopeNames).toContain('documents:read')
    expect(scopeNames).toContain('documents:write')
    expect(scopeNames).toContain('documents:publish')
    expect(scopeNames).toContain('documents:usage')
  })

  test('Key without documents scopes gets 403 on every documents endpoint', async () => {
    const { NextResponse } = await import('next/server')
    mockVerify.mockResolvedValue({
      success: false,
      response: NextResponse.json({ error: 'Forbidden: Missing documents scope' }, { status: 403 }),
    } as any)

    const req = new NextRequest('http://localhost:3000/api/admin/documents', { method: 'GET' })
    const params = Promise.resolve({ id: 'test-doc' })

    expect((await listDocs(req)).status).toBe(403)
    expect((await createDoc(new NextRequest('http://localhost:3000/api/admin/documents', { method: 'POST', body: '{}' }))).status).toBe(403)
    expect((await getDoc(req, { params })).status).toBe(403)
    expect((await patchDoc(new NextRequest('http://localhost:3000/api/admin/documents/test-doc', { method: 'PATCH', body: '{}' }), { params })).status).toBe(403)
    expect((await publishDoc(new NextRequest('http://localhost:3000/api/admin/documents/test-doc/publish', { method: 'POST', body: '{}' }), { params })).status).toBe(403)
    expect((await archiveDoc(new NextRequest('http://localhost:3000/api/admin/documents/test-doc/archive', { method: 'POST' }), { params })).status).toBe(403)
    expect((await patchLegalSchedule(new NextRequest('http://localhost:3000/api/admin/documents/legal-schedule/1', { method: 'PATCH', body: '{}' }), { params: Promise.resolve({ id: '1' }) })).status).toBe(403)
    expect((await getDocsUsage(req)).status).toBe(403)
  })

  test('Legal-value PATCH without source_reference is rejected with 400; with reference succeeds and flags documents', async () => {
    mockVerify.mockResolvedValue({
      success: true,
      auth: { type: 'api_key', key: { id: 'k1', name: 'muse ai', scopes: ['documents:write'] } },
    } as any)

    const badReq = new NextRequest('http://localhost:3000/api/admin/documents/legal-schedule/DEADLINE_DIR12_FILING', {
      method: 'PATCH',
      body: JSON.stringify({ data_value: { days: 30 } }),
    })
    const badRes = await patchLegalSchedule(badReq, { params: Promise.resolve({ id: 'DEADLINE_DIR12_FILING' }) })
    expect(badRes.status).toBe(400)

    const goodReq = new NextRequest('http://localhost:3000/api/admin/documents/legal-schedule/DEADLINE_DIR12_FILING', {
      method: 'PATCH',
      body: JSON.stringify({
        data_value: { days: 30 },
        source_reference: 'MCA Notification G.S.R. 123(E)',
      }),
    })
    const goodRes = await patchLegalSchedule(goodReq, { params: Promise.resolve({ id: 'DEADLINE_DIR12_FILING' }) })
    expect(goodRes.status).toBe(200)
    expect(mockUpdateSchedule).toHaveBeenCalled()
    expect(mockFlagReverify).toHaveBeenCalled()
  })

  test('Publish via API triggers IndexNow and hard-delete of published document is refused (400)', async () => {
    mockVerify.mockResolvedValue({
      success: true,
      auth: {
        type: 'api_key',
        key: { id: 'k1', name: 'muse ai', scopes: ['documents:write', 'documents:publish'] },
      },
    } as any)

    mockGetDoc.mockResolvedValue({
      id: 'doc-1',
      slug: 'test-resolution',
      status: 'draft',
    } as any)
    mockUpdateDoc.mockResolvedValue({
      document: { id: 'doc-1', slug: 'test-resolution', status: 'published' } as any,
      oldSlug: 'test-resolution',
      slugChanged: false,
    })

    const pubReq = new NextRequest('http://localhost:3000/api/admin/documents/test-resolution/publish', {
      method: 'POST',
      body: JSON.stringify({ action: 'publish' }),
    })
    const pubRes = await publishDoc(pubReq, { params: Promise.resolve({ id: 'test-resolution' }) })
    expect(pubRes.status).toBe(200)
    expect(mockSubmitIndexNow).toHaveBeenCalledWith([
      'https://www.corplawupdates.in/documents/test-resolution',
    ])

    // Now test refusing hard-delete on a published document
    mockGetDoc.mockResolvedValue({
      id: 'doc-1',
      slug: 'test-resolution',
      status: 'published',
    } as any)
    const delReq = new NextRequest('http://localhost:3000/api/admin/documents/test-resolution', {
      method: 'DELETE',
    })
    const delRes = await deleteDoc(delReq, { params: Promise.resolve({ id: 'test-resolution' }) })
    expect(delRes.status).toBe(400)
  })

  test('Generated .docx uses Bookman Old Style and includes the required footer stamp (Phase B)', async () => {
    const stamp = buildDocumentFooterStamp('Letter of Credit (Standby)', 'v1.2', '4 December 2026')
    expect(stamp).toBe(
      'CorpLawUpdates.in | Letter of Credit (Standby) v1.2 | Law as at 4 December 2026 | Draft template for reference — get it reviewed by your company secretary before use or filing.'
    )

    const buf = await compileUnifiedDocumentDocx({
      slug: 'letter-of-credit',
      title: 'Letter of Credit (Standby)',
      version: 'v1.2',
      law_as_at: '4 December 2026',
      governing_section: 'UCP 600 & Indian Contract Act, 1872',
      body: 'IRREVOCABLE STANDBY LETTER OF CREDIT\n\nWe hereby issue our Irrevocable Standby Letter of Credit.',
    })

    const zip = await JSZip.loadAsync(buf)
    const footerFile = Object.keys(zip.files).find((k) => /^word\/footer\d+\.xml$/.test(k))
    expect(footerFile).toBeTruthy()
    const footerXml = await zip.file(footerFile!)!.async('string')
    expect(footerXml).toContain('CorpLawUpdates.in | Letter of Credit (Standby) v1.2 | Law as at 4 December 2026')
    expect(footerXml).toContain('Bookman Old Style')
  })

  test('Bulk API updates 5 documents, reports each item individually (with partial success), and audit-logs every change (Phase C)', async () => {
    mockVerify.mockResolvedValue({
      success: true,
      auth: {
        type: 'api_key',
        key: { id: 'k1', name: 'muse ai', scopes: ['documents:write'] },
      },
    } as any)

    mockGetDoc.mockImplementation(async (slug: string) => {
      if (slug === 'missing-doc') return null
      return { id: `id-${slug}`, slug, status: 'published' } as any
    })
    mockUpdateDoc.mockImplementation(async (slug: string, patch: any) => ({
      document: { id: `id-${slug}`, slug, ...patch } as any,
      oldSlug: slug,
      slugChanged: false,
    }))

    const slugs = ['doc-1', 'doc-2', 'doc-3', 'doc-4', 'doc-5']
    const bulkReq = new NextRequest('http://localhost:3000/api/admin/documents/bulk', {
      method: 'PATCH',
      body: JSON.stringify({
        operation: 'update',
        slugs,
        updates: { seo_description: 'Updated SEO description for 2026' },
      }),
    })
    const res = await bulkDocs(bulkReq)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.total).toBe(5)
    expect(json.succeeded).toBe(5)
    expect(json.failed).toBe(0)
    expect(json.results).toHaveLength(5)
    expect(json.results.every((r: any) => r.ok === true)).toBe(true)
    expect(logApiAudit).toHaveBeenCalledTimes(5)

    // Partial failure test (one missing doc must be reported individually)
    const partialReq = new NextRequest('http://localhost:3000/api/admin/documents/bulk', {
      method: 'PATCH',
      body: JSON.stringify({
        operation: 'update',
        slugs: ['doc-1', 'missing-doc'],
        updates: { tags: ['mca'] },
      }),
    })
    const partialRes = await bulkDocs(partialReq)
    const partialJson = await partialRes.json()
    expect(partialJson.succeeded).toBe(1)
    expect(partialJson.failed).toBe(1)
    expect(partialJson.results[1]).toMatchObject({ target: 'missing-doc', ok: false, status: 404 })
  })

  test('Document feedback endpoint refuses keys without documents:read (403)', async () => {
    const { NextResponse } = await import('next/server')
    mockVerify.mockResolvedValue({
      success: false,
      response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
    } as any)

    const req = new NextRequest('http://localhost:3000/api/admin/documents/feedback', { method: 'GET' })
    expect((await getDocsFeedback(req)).status).toBe(403)
  })

  test('POST /api/admin/documents and PATCH /api/admin/documents/[id] succeed with auth.auth (no 500 empty body)', async () => {
    mockVerify.mockResolvedValue({
      success: true,
      auth: {
        type: 'api_key',
        key: { id: 'k1', name: 'muse ai', scopes: ['documents:write'] },
      },
    } as any)

    mockCreateDoc.mockResolvedValue({
      id: 'new-doc-id',
      slug: 'muse-test-draft',
      title: 'Muse Test Draft',
      doc_type: 'template',
      status: 'draft',
    } as any)
    mockUpdateDoc.mockResolvedValue({
      document: {
        id: 'bg-id',
        slug: 'bank-guarantee',
        title: 'Bank Guarantee (Performance/Financial)',
        seo_title: 'Updated BG Title',
        status: 'published',
      } as any,
      oldSlug: 'bank-guarantee',
      slugChanged: false,
    })

    const createReq = new NextRequest('http://localhost:3000/api/admin/documents', {
      method: 'POST',
      body: JSON.stringify({ title: 'Muse Test Draft', slug: 'muse-test-draft' }),
    })
    const createRes = await createDoc(createReq)
    expect(createRes.status).toBe(201)
    const createJson = await createRes.json()
    expect(createJson.document.slug).toBe('muse-test-draft')

    const patchReq = new NextRequest('http://localhost:3000/api/admin/documents/bank-guarantee', {
      method: 'PATCH',
      body: JSON.stringify({ seo_title: 'Updated BG Title' }),
    })
    const patchRes = await patchDoc(patchReq, { params: Promise.resolve({ id: 'bank-guarantee' }) })
    expect(patchRes.status).toBe(200)
    const patchJson = await patchRes.json()
    expect(patchJson.document.seo_title).toBe('Updated BG Title')
  })
})
