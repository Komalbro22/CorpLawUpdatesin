import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-server';
import { supabaseDocumentsAdmin } from '@/lib/supabase-documents-server';
import { requireSuperAdmin } from '@/lib/admin-auth';

const docDb = supabaseDocumentsAdmin || supabaseAdmin;

export async function GET() {
  try {
    const auth = await requireSuperAdmin();
    if (!auth.ok) return auth.response;
    const { data, error } = await docDb
      .from('learning_queue')
      .select('*')
      .eq('status', 'pending')
      .eq('validation_passed', true)
      .order('frequency_count', { ascending: false });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ items: data || [] });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
