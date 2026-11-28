import { extractApiErrorMessage } from '../lib/client-api-error'

describe('Phase 2-4 Fixes Regression Suite', () => {
  it('extractApiErrorMessage handles string, object { code, message }, and fallback cleanly', () => {
    expect(extractApiErrorMessage({ error: 'Simple error' })).toBe('Simple error')
    expect(extractApiErrorMessage({ error: { code: 'VALIDATION_ERROR', message: 'Slug already exists' } })).toBe('Slug already exists')
    expect(extractApiErrorMessage({ message: 'Top-level message' })).toBe('Top-level message')
    expect(extractApiErrorMessage(null, 'Default fallback')).toBe('Default fallback')
    expect(extractApiErrorMessage({}, 'Default fallback')).toBe('Default fallback')
  })

  it('banner catalog uses valid ImpactEnum ("Lower" instead of "Low")', async () => {
    const fs = await import('fs')
    const path = await import('path')
    const catalogSrc = fs.readFileSync(path.join(process.cwd(), 'app/api/banner/catalog/route.ts'), 'utf8')
    expect(catalogSrc).not.toMatch(/impact:\s*['"]Low['"]/)
    expect(catalogSrc).toMatch(/impact:\s*['"]Lower['"]/)
  })

  it('articles/webmcp enforces published_at and hide_from_listings filters', async () => {
    const fs = await import('fs')
    const path = await import('path')
    const src = fs.readFileSync(path.join(process.cwd(), 'app/api/articles/webmcp/route.ts'), 'utf8')
    expect(src).toContain(".not('published_at', 'is', null)")
    expect(src).toContain(".eq('hide_from_listings', false)")
  })

  it('compliance/webmcp filters is_deleted=false and uses word-boundary month matching', async () => {
    const fs = await import('fs')
    const path = await import('path')
    const src = fs.readFileSync(path.join(process.cwd(), 'app/api/compliance/webmcp/route.ts'), 'utf8')
    expect(src).toContain(".eq('is_deleted', false)")
    expect(src).toContain('monthNumRegex')
    expect(src).toContain('formNameRaw')
  })

  it('.well-known/webmcp includes Access-Control-Allow-Origin: *', async () => {
    const fs = await import('fs')
    const path = await import('path')
    const src = fs.readFileSync(path.join(process.cwd(), 'app/.well-known/webmcp/route.ts'), 'utf8')
    expect(src).toContain("'Access-Control-Allow-Origin': '*'")
  })

  it('google-indexing and indexnow include AbortSignal.timeout', async () => {
    const fs = await import('fs')
    const path = await import('path')
    const gIdx = fs.readFileSync(path.join(process.cwd(), 'lib/google-indexing.ts'), 'utf8')
    const idxNow = fs.readFileSync(path.join(process.cwd(), 'lib/indexnow.ts'), 'utf8')
    expect(gIdx).toContain('AbortSignal.timeout(')
    expect(idxNow).toContain('AbortSignal.timeout(')
  })
})
