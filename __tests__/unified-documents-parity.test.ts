let storedMeta: Record<string, string> = {}

jest.mock('@/lib/supabase-server', () => ({
  supabaseAdmin: {
    from: jest.fn((table: string) => {
      if (table === 'site_settings') {
        return {
          select: jest.fn(() => ({
            like: jest.fn(async (col: string, pattern: string) => {
              const prefix = pattern.replace(/%$/, '')
              const rows = Object.entries(storedMeta)
                .filter(([k]) => k.startsWith(prefix))
                .map(([key, value]) => ({ key, value }))
              return { data: rows, error: null }
            }),
            in: jest.fn(async (_col: string, keys: string[]) => {
              const rows = keys
                .filter((k) => k in storedMeta)
                .map((key) => ({ key, value: storedMeta[key] }))
              return { data: rows, error: null }
            }),
            eq: jest.fn((_col: string, key: string) => ({
              maybeSingle: jest.fn(async () => ({
                data: key in storedMeta ? { value: storedMeta[key] } : null,
                error: null,
              })),
            })),
          })),
          upsert: jest.fn(async (payload: any) => {
            storedMeta[payload.key] = payload.value
            return { error: null }
          }),
        }
      }
      const chain: any = {
        select: jest.fn(() => chain),
        order: jest.fn(() => chain),
        eq: jest.fn(() => chain),
        neq: jest.fn(() => chain),
        maybeSingle: jest.fn(async () => ({ data: null, error: null })),
        update: jest.fn(() => chain),
        then: (resolve: any) => resolve({ data: [], error: null }),
      }
      return chain
    }),
  },
}))

jest.mock('@/lib/document-sets-data', () => ({
  listAllDocumentSets: jest.fn(async () => [
    {
      id: 'set-director-appointment',
      slug: 'director-appointment-set',
      title: 'Director Appointment Document Set',
      status: 'published',
      quick_answer: 'Seed quick answer',
      description: 'Seed legally verified description',
      faqs: [],
      seo_title: 'Seed SEO Title',
      seo_description: 'Seed SEO Description',
      variant_tags: [],
      version: 'v1.0',
      law_as_at: '2026-11-07',
      last_verified: '2026-11-07',
      reviewer_name: null,
      reviewer_status: 'under_review',
      reviewer_date: null,
      common_mistakes: [],
      needs_reverification: false,
      reverification_notes: null,
      created_at: '2026-11-07T00:00:00.000Z',
      updated_at: '2026-11-07T00:00:00.000Z',
    },
  ]),
  getDocumentSet: jest.fn(async () => ({
    changelog: [],
    documents: [],
  })),
  updateDocumentSetInDb: jest.fn(async () => ({})),
}))

describe('Unified Documents Write/Read Parity (Set & Standalone)', () => {
  beforeEach(() => {
    storedMeta = {}
  })

  it('persists and reads back fields for standalone document board-resolution-for-dividend-declaration', async () => {
    const { updateUnifiedDocument, getUnifiedDocument } = await import('@/lib/unified-documents')
    const sampleFields = [
      { id: 'COMPANY_NAME', type: 'text', label: 'Company Name', required: true },
    ]

    const { document } = await updateUnifiedDocument('board-resolution-for-dividend-declaration', {
      fields: sampleFields,
      body: '<p>Full resolution text</p>',
    })

    expect(document.fields).toEqual(sampleFields)
    expect(document.body).toBe('<p>Full resolution text</p>')

    const readBack = await getUnifiedDocument('board-resolution-for-dividend-declaration')
    expect(readBack?.fields).toEqual(sampleFields)
  })

  it('persists and reads back who_signs, when_filed, changelog, and description deterministically for set records', async () => {
    const { updateUnifiedDocument, getUnifiedDocument } = await import('@/lib/unified-documents')
    const changelogEntry = [{ version: 'v1.1', date: '2026-12-05', note: 'Removed legally verified claim' }]

    await updateUnifiedDocument('director-appointment-set', {
      description: 'Updated set description without unverified claim and full length exceeding 260 characters '.repeat(3),
      seo_title: 'Director Appointment Set | Companies Act 2013',
      seo_description: 'Complete 10-document pack for appointing a director.',
      who_signs: 'Chairman / Managing Director',
      when_filed: 'Within 30 days of appointment (DIR-12)',
      changelog: changelogEntry,
      version: 'v1.1',
    })

    const readBack = await getUnifiedDocument('director-appointment-set')
    expect(readBack?.who_signs).toBe('Chairman / Managing Director')
    expect(readBack?.when_filed).toBe('Within 30 days of appointment (DIR-12)')
    expect(readBack?.changelog).toEqual(changelogEntry)
    expect(readBack?.seo_title).toBe('Director Appointment Set | Companies Act 2013')
    expect(readBack?.version).toBe('v1.1')
    expect(readBack?.description).toContain('Updated set description')
  })

  it('persists set_slug, step_number, and doc_type on update and rejects non-updatable fields', async () => {
    const {
      updateUnifiedDocument,
      getUnifiedDocument,
      validateUpdatableDocumentPatch,
    } = await import('@/lib/unified-documents')

    expect(validateUpdatableDocumentPatch({ set_slug: 'share-transfer-set', step_number: 3 })).toEqual([])
    expect(validateUpdatableDocumentPatch({ id: 'x', bogus_field: 1 })).toEqual(['id', 'bogus_field'])

    await updateUnifiedDocument('share-transfer-deed', {
      set_slug: 'share-transfer-set',
      step_number: 3,
      doc_type: 'spoke',
    })

    const readBack = await getUnifiedDocument('share-transfer-deed')
    expect(readBack?.set_slug).toBe('share-transfer-set')
    expect(readBack?.step_number).toBe(3)
    expect(readBack?.doc_type).toBe('spoke')
    expect(readBack?.slug).toBe('share-transfer-deed')
  })
})
