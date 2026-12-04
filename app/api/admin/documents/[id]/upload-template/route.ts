import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminOrKey, logApiAudit, getClientIp } from '@/lib/api-key-auth'
import { supabaseAdmin } from '@/lib/supabase-server'
import { getUnifiedDocument, updateUnifiedDocument } from '@/lib/unified-documents'
import { isDocxZipBuffer, isPdfBuffer } from '@/lib/security-utils'

export const dynamic = 'force-dynamic'

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminOrKey(req, 'documents:write')
  if (!auth.success) return auth.response

  const ip = getClientIp(req)
  const { id } = await params

  try {
    const existing = await getUnifiedDocument(id)
    if (!existing) {
      return NextResponse.json({ error: `Document '${id}' not found` }, { status: 404 })
    }

    const formData = await req.formData()
    const file = formData.get('file') as File | null
    const newVersion = (formData.get('version') as string | null) || 'v1.1'

    if (!file) {
      return NextResponse.json({ error: 'Missing required field: file' }, { status: 400 })
    }

    if (!/^[a-zA-Z0-9._-]+$/.test(newVersion) || newVersion.includes('..')) {
      return NextResponse.json({ error: 'Invalid version format.' }, { status: 400 })
    }

    const ext = file.name.split('.').pop()?.toLowerCase()
    if (ext !== 'docx' && ext !== 'pdf') {
      return NextResponse.json(
        { error: 'Invalid file type. Only .docx and .pdf files are allowed.' },
        { status: 400 }
      )
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'File size exceeds 10MB limit.' }, { status: 400 })
    }

    const fileBuffer = Buffer.from(await file.arrayBuffer())
    if ((ext === 'pdf' && !isPdfBuffer(fileBuffer)) || (ext === 'docx' && !isDocxZipBuffer(fileBuffer))) {
      return NextResponse.json(
        { error: `File content does not match expected .${ext} format.` },
        { status: 400 }
      )
    }

    const oldUrl = ext === 'docx' ? existing.docx_url : existing.pdf_url
    const supersededFiles = [...(existing.superseded_files || [])]
    if (oldUrl) {
      supersededFiles.push({
        version: existing.version,
        url: oldUrl,
        replaced_at: new Date().toISOString(),
      })
    }

    const filename = `${existing.slug}-${newVersion}.${ext}`
    const storagePath = `documents/${filename}`
    let publicUrl = `/api/documents/${existing.slug}/download?format=${ext}`

    try {
      const { data: uploadData, error: uploadErr } = await supabaseAdmin.storage
        .from('media')
        .upload(storagePath, fileBuffer, {
          contentType:
            file.type ||
            (ext === 'docx'
              ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
              : 'application/pdf'),
          upsert: true,
        })
      if (!uploadErr && uploadData) {
        const { data: urlData } = supabaseAdmin.storage.from('media').getPublicUrl(storagePath)
        if (urlData?.publicUrl) publicUrl = urlData.publicUrl
      }
    } catch {
      // Storage fallback
    }

    const { document } = await updateUnifiedDocument(existing.slug, {
      version: newVersion,
      superseded_files: supersededFiles,
      ...(ext === 'docx' ? { docx_url: publicUrl } : { pdf_url: publicUrl }),
    })

    await logApiAudit({
      keyId: auth.auth?.type === 'api_key' ? auth.auth?.key?.id : null,
      keyName: auth.auth?.type === 'api_key' ? auth.auth?.key?.name : `admin:${(auth.auth?.role || 'admin')}`,
      action: 'documents:upload_template',
      entityType: 'document',
      entityId: document.slug,
      ip,
      status: 'success',
      details: { version: newVersion, ext, supersededCount: supersededFiles.length },
    })

    return NextResponse.json({
      ok: true,
      document,
      superseded_files: supersededFiles,
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Upload failed' }, { status: 500 })
  }
}
