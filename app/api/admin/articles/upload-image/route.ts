/* eslint-disable react/no-unescaped-entities */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminSession } from '@/lib/admin-auth'
import { supabaseAdmin } from '@/lib/supabase-server'
import { detectImageMagicBytes } from '@/lib/security-utils'

export async function POST(request: NextRequest) {
    if (!await verifyAdminSession()) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    try {
        const formData = await request.formData()
        const file = formData.get('file') as File
        if (!file) {
            return NextResponse.json({ error: 'No file provided' }, { status: 400 })
        }

        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
        if (!allowedTypes.includes(file.type)) {
            return NextResponse.json({ error: 'Invalid file type. Use JPEG, PNG, WebP, or GIF.' }, { status: 400 })
        }

        const maxSize = 5 * 1024 * 1024
        if (file.size > maxSize) {
            return NextResponse.json({ error: 'File too large. Maximum size is 5MB.' }, { status: 400 })
        }

        const bytes = await file.arrayBuffer()
        const buffer = Buffer.from(bytes)

        const detected = detectImageMagicBytes(buffer)
        if (!detected) {
            return NextResponse.json({ error: 'Invalid image content. Magic bytes must match JPEG, PNG, WebP, or GIF.' }, { status: 400 })
        }

        const timestamp = Date.now().toString()
        const baseName = file.name
          .replace(/\.[^.]+$/, '')
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, '-')
          .replace(/-+/g, '-')
          .replace(/^-|-$/g, '') || 'image'

        const fileName = `${timestamp}-${baseName}.${detected.ext}`

        const { data, error } = await supabaseAdmin
            .storage
            .from('article-images')
            .upload(fileName, buffer, {
                contentType: detected.mime,
                upsert: true,
                cacheControl: '31536000',
            })

        if (error) {
            return NextResponse.json({ error: error.message }, { status: 500 })
        }

        const proxiedUrl = `https://www.corplawupdates.in/api/storage-proxy/article-images/${fileName}`

        return NextResponse.json({ url: proxiedUrl })
    } catch (err) {
        return NextResponse.json({ error: 'Failed to upload image' }, { status: 500 })
    }
}
