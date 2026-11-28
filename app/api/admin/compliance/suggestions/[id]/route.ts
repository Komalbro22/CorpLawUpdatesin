import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { verifyAdminSession } from '@/lib/admin-auth'
import { supabaseAdmin } from '@/lib/supabase-server'
import { invalidateCache } from '@/lib/redis-cache'
import { revalidateComplianceMutation } from '@/lib/content-revalidation'

const ALLOWED_SUGGESTION_FIELDS = new Set([
  'form_name',
  'compliance_title',
  'due_date',
  'applicable_to',
  'penalty',
  'regulation_reference',
  'frequency',
  'official_link',
  'description',
])

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {

      try {
        void cookies()
      if (!await verifyAdminSession()) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }

      const body = await request.json()
      const { action, admin_note } = body

      if (action === 'approve') {
        const { data: suggestion, error: fetchError } = await supabaseAdmin
          .from('compliance_suggestions')
          .select('*')
          .eq('id', (await params).id)
          .single()

        if (fetchError || !suggestion) {
          return NextResponse.json({ error: 'Suggestion not found' }, { status: 404 })
        }

        // New entry — insert into compliance_entries
        if (suggestion.suggestion_type === 'new_entry') {
          const entryData = body.override_data || {}
          const { error: insertErr } = await supabaseAdmin
            .from('compliance_entries')
            .insert({
              regulator: entryData.regulator || suggestion.regulator,
              form_name: entryData.form_name || suggestion.form_name,
              compliance_title: entryData.compliance_title || suggestion.compliance_title,
              due_date: entryData.due_date || suggestion.due_date,
              applicable_to: entryData.applicable_to || suggestion.applicable_to,
              penalty: entryData.penalty || suggestion.penalty,
              regulation_reference: entryData.regulation_reference || suggestion.regulation_reference,
              frequency: entryData.frequency || 'annual',
              official_link: entryData.official_link || null,
              description: entryData.description || null,
              created_by: `community:${suggestion.user_email}`,
              contributor_name: suggestion.user_name,
              contributor_profession: suggestion.user_profession,
              contributor_email: suggestion.user_email,
              is_verified: false,
              is_active: true,
            })

          if (insertErr) {
            return NextResponse.json(
              { error: `Failed to create compliance entry: ${insertErr.message}` },
              { status: 400 }
            )
          }
        }

        // Error report — update existing entry with correction and contributor credit
        if (
          suggestion.suggestion_type === 'error_report' &&
          suggestion.compliance_entry_id &&
          suggestion.error_field &&
          suggestion.suggested_correction
        ) {
          if (!ALLOWED_SUGGESTION_FIELDS.has(suggestion.error_field)) {
            return NextResponse.json(
              { error: `Disallowed error_field "${suggestion.error_field}"` },
              { status: 400 }
            )
          }

          const { data: currentEntry } = await supabaseAdmin
            .from('compliance_entries')
            .select('correction_count')
            .eq('id', suggestion.compliance_entry_id)
            .single()

          const { error: updateEntryErr } = await supabaseAdmin
            .from('compliance_entries')
            .update({
              [suggestion.error_field]: suggestion.suggested_correction,
              contributor_name: suggestion.user_name,
              contributor_profession: suggestion.user_profession,
              contributor_email: suggestion.user_email,
              correction_count: (currentEntry?.correction_count || 0) + 1,
              updated_at: new Date().toISOString(),
            })
            .eq('id', suggestion.compliance_entry_id)

          if (updateEntryErr) {
            return NextResponse.json(
              { error: `Failed to apply correction: ${updateEntryErr.message}` },
              { status: 400 }
            )
          }
        }

        // Mark suggestion as live
        const { error: markLiveErr } = await supabaseAdmin
          .from('compliance_suggestions')
          .update({
            status: 'live',
            admin_note: admin_note || null,
            reviewed_at: new Date().toISOString(),
            reviewed_by: 'admin',
          })
          .eq('id', (await params).id)

        if (markLiveErr) {
          return NextResponse.json({ error: markLiveErr.message }, { status: 500 })
        }

        // Invalidate active calendar entries cache and revalidate pages
        await invalidateCache('compliance_entries:active')
        revalidateComplianceMutation()

        return NextResponse.json({ success: true, action: 'approved' })
      }

      if (action === 'reject') {
        const { error } = await supabaseAdmin
          .from('compliance_suggestions')
          .update({
            status: 'rejected',
            admin_note: admin_note || null,
            reviewed_at: new Date().toISOString(),
            reviewed_by: 'admin',
          })
          .eq('id', (await params).id)

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 })
        }

        return NextResponse.json({ success: true, action: 'rejected' })
      }

      return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
      } catch (error) {
  const err = error as Error & { digest?: string };
            if (err.digest === 'DYNAMIC_SERVER_USAGE' || err.message?.includes('Dynamic server usage')) {
              throw error;
            }

        console.error('[API Error]', error);
        return NextResponse.json(
          { error: 'Internal server error' },
          { status: 500 }
        );
      }
}
