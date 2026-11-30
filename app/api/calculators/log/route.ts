import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

const ALLOWED_CALCULATOR_TYPES = new Set([
  'mca_late_fee',
  'llp_late_fee',
  'msme_penalty',
  'ccfs_savings',
  'ibbi_fee',
  'cin_decoder',
])

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { calculator_type, input_data, result_data } = body ?? {}

    if (
      typeof calculator_type !== 'string' ||
      !ALLOWED_CALCULATOR_TYPES.has(calculator_type)
    ) {
      return NextResponse.json(
        { error: 'Invalid or missing calculator_type' },
        { status: 400 }
      )
    }

    const { error } = await supabaseAdmin.from('calculator_usage').insert({
      calculator_type,
      input_data: input_data && typeof input_data === 'object' ? input_data : {},
      result_data: result_data && typeof result_data === 'object' ? result_data : {},
    })

    if (error) {
      console.error('[calculators/log] insert error:', error.message)
      return NextResponse.json({ ok: false }, { status: 200 })
    }

    return NextResponse.json({ ok: true }, { status: 201 })
  } catch (err) {
    console.error('[calculators/log] unexpected error:', err)
    return NextResponse.json({ ok: false }, { status: 200 })
  }
}
