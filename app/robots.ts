import { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const BASE_URL = 'https://www.corplawupdates.in'

  // AI & Search Citation Bots allowed on public articles and tools
  const aiSearchBots = [
    'GPTBot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'PerplexityBot',
    'Perplexity-User',
    'ClaudeBot',
    'Claude-Searchbot',
    'Claude-Web',
    'anthropic-ai',
    'Google-Extended',
    'Applebot-Extended',
    'cohere-ai',
    'Meta-ExternalAgent',
    'Googlebot-Image',
  ]

  // Abusive / non-essential high-frequency scrapers that exhaust Vercel bandwidth
  const abusiveScrapers = [
    'Bytespider',
    'CCBot',
    'Amazonbot',
    'MJ12bot',
    'DotBot',
    'PetalBot',
    'DataForSeoBot',
    'Barkrowler',
    'Seekport',
  ]

  const aiRules = aiSearchBots.map(bot => ({
    userAgent: bot,
    allow: [
      '/',
      '/api/og',
      '/api/feed.xml',
      '/api/search',
      '/api/calculators/webmcp',
      '/api/calculators/webmcp-llp',
      '/api/compliance/webmcp',
      '/api/rbi/webmcp',
      '/api/articles/webmcp',
      '/api/documents/webmcp',
    ],
    disallow: ['/admin/', '/api/admin/', '/sitemap/companies/', '/company/', '/api/'],
  }))

  const scraperRules = abusiveScrapers.map(bot => ({
    userAgent: bot,
    disallow: ['/'],
  }))

  return {
    rules: [
      {
        userAgent: 'Mediapartners-Google',
        allow: '/',
        disallow: ['/admin/', '/api/admin/'],
      },
      ...scraperRules,
      ...aiRules,
      {
        userAgent: '*',
        allow: ['/', '/api/og', '/api/feed.xml'],
        disallow: [
          '/api/',
          '/admin/',
          '/sitemap/companies/',
          '/company/',
          '/bookmarks',
          '/documents/saved',
        ],
      },
    ],
    sitemap: [
      `${BASE_URL}/sitemap.xml`,
      `${BASE_URL}/news-sitemap.xml`,
    ],
  }
}


