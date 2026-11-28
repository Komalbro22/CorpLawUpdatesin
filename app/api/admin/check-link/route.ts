import { NextResponse } from 'next/server'
import { verifyAdminSession } from '@/lib/admin-auth'
import { validateExternalUrlWithDns } from '@/lib/security-utils'

async function safeFetchWithRedirects(
  initialUrl: string,
  method: 'HEAD' | 'GET',
  maxRedirects = 3
): Promise<Response> {
  let currentUrl = initialUrl
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const check = await validateExternalUrlWithDns(currentUrl)
    if (!check.ok) {
      throw new Error(check.reason)
    }
    const res = await fetch(check.url.toString(), {
      method,
      redirect: 'manual',
      headers: {
        'User-Agent': 'CorpLawUpdates-LinkChecker/1.0',
      },
      signal: AbortSignal.timeout(5000),
    })

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location')
      if (!location || hop === maxRedirects) {
        return res
      }
      currentUrl = new URL(location, check.url).toString()
      continue
    }

    return res
  }
  throw new Error('Too many redirects')
}

export async function GET(request: Request) {
  if (!await verifyAdminSession()) {
    return NextResponse.json(
      { error: 'Unauthorized' }, { status: 401 }
    )
  }

  const { searchParams } = new URL(request.url)
  const url = searchParams.get('url')

  if (!url) {
    return NextResponse.json(
      { error: 'URL required' }, { status: 400 }
    )
  }

  const validation = await validateExternalUrlWithDns(url)
  if (!validation.ok) {
    return NextResponse.json(
      { error: 'Invalid or unsafe URL' }, { status: 400 }
    )
  }

  try {
    const res = await safeFetchWithRedirects(validation.url.toString(), 'HEAD')

    return NextResponse.json({
      ok: res.ok,
      status: res.status,
    })
  } catch {
    // Fallback to GET in case HEAD request is not allowed/supported
    try {
      const res = await safeFetchWithRedirects(validation.url.toString(), 'GET')
      return NextResponse.json({
        ok: res.ok,
        status: res.status,
      })
    } catch {
      return NextResponse.json({
        ok: false,
        status: 0,
      })
    }
  }
}
