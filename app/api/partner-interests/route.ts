import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabase-server'
import { ratelimit } from '@/lib/ratelimit'
import { getClientIp } from '@/lib/api-key-auth'

export const dynamic = 'force-dynamic'

const partnerInterestSchema = z.object({
  firm_or_individual_name: z.string().trim().min(2).max(200),
  qualification: z.string().trim().max(100).nullable().optional(),
  experience_years: z.number().int().min(0).max(80).nullable().optional(),
  website: z.string().trim().max(300).nullable().optional(),
  services: z.array(z.string().max(100)).max(20).optional(),
  partnership_types: z.array(z.string().max(100)).max(20).optional(),
  product_description: z.string().trim().max(2000).nullable().optional(),
  message: z.string().trim().max(2000).nullable().optional(),
  contact_preference: z.string().trim().max(50).nullable().optional(),
  contact_value: z.string().trim().max(200).nullable().optional(),
  additional_notes: z.string().trim().max(5000).nullable().optional(),
})

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req)
    if (ratelimit) {
      const rl = await ratelimit.limit(`partner-interests:${ip}`)
      if (!rl.success) {
        return NextResponse.json(
          { error: 'Too many submissions. Please try again later.' },
          { status: 429 }
        )
      }
    }

    const body = await req.json().catch(() => null)
    const parsed = partnerInterestSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid submission fields.' },
        { status: 400 }
      )
    }

    const payload = {
      ...parsed.data,
      status: 'pending',
    }

    let { error } = await supabaseAdmin.from('partner_interests').insert([payload])

    if (error && (error.message?.includes('column') || error.code === 'PGRST204' || error.code === '42703')) {
      const { partnership_types: _pt, product_description: _pd, message: _m, ...corePayload } = payload
      const fallbackRes = await supabaseAdmin.from('partner_interests').insert([corePayload])
      error = fallbackRes.error
    }

    if (error) {
      console.error('[Partner Interests POST Error]', error)
      return NextResponse.json({ error: 'Failed to submit form.' }, { status: 500 })
    }

    return NextResponse.json({ success: true }, { status: 201 })
  } catch (err) {
    console.error('[Partner Interests Exception]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
