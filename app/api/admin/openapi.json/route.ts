import { NextResponse } from 'next/server'
import { ALL_API_SCOPES } from '@/lib/api-key-auth'

export const dynamic = 'force-static'
export const revalidate = 3600

export async function GET() {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.corplawupdates.in'

  const spec = {
    openapi: '3.1.0',
    info: {
      title: 'CorpLawUpdates Admin & Agent API',
      version: '2.75.12',
      description: 'Scoped API-key and Admin session API for CorpLawUpdates.in content, glossary, compliance calendar, banners, and newsletter workflows.',
    },
    servers: [{ url: baseUrl }],
    components: {
      securitySchemes: {
        BearerAuth: { type: 'http', scheme: 'bearer', description: 'clk_* API key via Authorization: Bearer <key>' },
        ApiKeyHeader: { type: 'apiKey', in: 'header', name: 'x-api-key', description: 'clk_* API key via x-api-key header' },
      },
    },
    security: [{ BearerAuth: [] }, { ApiKeyHeader: [] }],
    'x-scopes': ALL_API_SCOPES,
    paths: {
      '/api/admin/whoami': { get: { summary: 'Verify caller identity, scopes, and key metadata' } },
      '/api/admin/articles': {
        get: { summary: 'List articles with pagination & filters', 'x-scope': 'articles:read' },
        post: { summary: 'Create article', 'x-scope': 'articles:write' },
      },
      '/api/admin/articles/{id}': {
        get: { summary: 'Get single article', 'x-scope': 'articles:read' },
        put: { summary: 'Update article', 'x-scope': 'articles:write' },
        delete: { summary: 'Delete draft article', 'x-scope': 'articles:delete' },
      },
      '/api/admin/glossary': {
        get: { summary: 'List glossary terms', 'x-scope': 'glossary:read' },
        post: { summary: 'Create glossary term', 'x-scope': 'glossary:write' },
      },
      '/api/admin/glossary/bulk': {
        post: { summary: 'Bulk upsert up to 100 glossary terms', 'x-scope': 'glossary:write' },
      },
      '/api/admin/calendar/entries': {
        get: { summary: 'List compliance calendar entries', 'x-scope': 'calendar:read' },
        post: { summary: 'Create compliance calendar entry', 'x-scope': 'calendar:write' },
      },
      '/api/admin/calendar/import': {
        post: { summary: 'Bulk import calendar entries (supports dry_run)', 'x-scope': 'calendar:write' },
      },
      '/api/banner/catalog': {
        get: { summary: 'Get banner regulator themes, icons, and example specs', 'x-scope': 'banner:preview' },
      },
      '/api/banner/preview': {
        post: { summary: 'Render banner preview PNG from spec', 'x-scope': 'banner:preview' },
      },
      '/api/admin/newsletter/campaigns': {
        get: { summary: 'List newsletter campaigns', 'x-scope': 'newsletter:read' },
        post: { summary: 'Create newsletter campaign draft', 'x-scope': 'newsletter:write' },
      },
    },
  }

  return NextResponse.json(spec, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  })
}
