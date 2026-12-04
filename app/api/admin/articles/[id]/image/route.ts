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
        const file = formData.get('file') as File | null

        if (!file) {
            return NextResponse.json({ error: 'No file provided' }, { status: 400 })
        }

        if (file.size > 5 * 1024 * 1024) {
            return NextResponse.json({ error: 'File too large (max 5MB)' }, { status: 400 })
        }

        const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
        if (!validTypes.includes(file.type)) {
            return NextResponse.json({ error: 'Invalid file type' }, { status: 400 })
        }

        const arrayBuffer = await file.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)

        const detected = detectImageMagicBytes(buffer)
        if (!detected) {
            return NextResponse.json({ error: 'Invalid image content' }, { status: 400 })
        }

        const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}.${detected.ext}`

        const { error } = await supabaseAdmin.storage
            .from('article-images')
            .upload(filename, buffer, {
                contentType: detected.mime,
                upsert: false,
                cacheControl: '31536000',
            })

        if (error) {
            return NextResponse.json({ error: 'Upload failed' }, { status: 500 })
        }

        const publicUrl = `https://www.corplawupdates.in/api/storage-proxy/article-images/${filename}`

        return NextResponse.json({
            url: publicUrl,
            filename,
            markdown: `![image](${publicUrl})`
        })
    } catch (err: unknown) {
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
