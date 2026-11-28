import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-server';
import { supabaseDocumentsAdmin } from '@/lib/supabase-documents-server';
import { requireSuperAdmin } from '@/lib/admin-auth';

const docDb = supabaseDocumentsAdmin || supabaseAdmin;

type PlacementDSL = { action: string; anchor: string; anchor_type: string; fallback: string; };

export async function POST(request: Request) {
  try {
    const auth = await requireSuperAdmin();
    if (!auth.ok) return auth.response;
    const { queueItemId, proposed_intent, ai_clause_draft, variables_schema, document_type } = await request.json();

    // Fetch the queue item
    const { data: item, error: fetchError } = await docDb
      .from('learning_queue')
      .select('*')
      .eq('id', queueItemId)
      .single();

    if (fetchError || !item) {
      return NextResponse.json({ error: 'Queue item not found' }, { status: 404 });
    }

    const finalIntentName = (proposed_intent || item.proposed_intent || '').trim().toUpperCase();
    const finalClauseContent = ai_clause_draft || item.ai_clause_draft;
    const finalVarSchema = variables_schema || item.variables_schema;
    const finalDocType = (document_type || item.document_type || 'GENERAL').trim();

    if (!finalIntentName) {
      return NextResponse.json({ error: 'Intent name is required' }, { status: 400 });
    }

    // Create the intent (or find existing)
    let intentId: string;
    const { data: existingIntent } = await docDb
      .from('intents')
      .select('id')
      .eq('name', finalIntentName)
      .single();

    if (existingIntent) {
      intentId = existingIntent.id;
    } else {
      // Generate embedding for the new intent
      const { getEmbedding } = await import('@/lib/gemini');
      const embedding = await getEmbedding(finalIntentName.replace(/_/g, ' ').toLowerCase());

      const { data: newIntent, error: intentError } = await docDb
        .from('intents')
        .insert({ name: finalIntentName, embedding, description: item.generalized_prompt || finalIntentName })
        .select('id')
        .single();

      if (intentError || !newIntent) {
        return NextResponse.json({ error: 'Failed to create intent: ' + intentError?.message }, { status: 500 });
      }
      intentId = newIntent.id;
    }

    // Create the clause (version 1)
    const defaultPlacement: PlacementDSL = {
      action: 'APPEND',
      anchor: '',
      anchor_type: 'REGEX',
      fallback: 'BOTTOM',
    };

    const { data: newClause, error: clauseError } = await docDb
      .from('clauses')
      .insert({
        version: 1,
        is_active: true,
        document_type: finalDocType,
        category: 'INSERT',
        content: finalClauseContent,
        variables: finalVarSchema,
        placement_rules: defaultPlacement,
      })
      .select('id')
      .single();

    if (clauseError || !newClause) {
      return NextResponse.json({ error: 'Failed to create clause: ' + clauseError?.message }, { status: 500 });
    }

    // Create or update the rule linking intent → clause
    const { error: ruleError } = await docDb
      .from('rules')
      .upsert(
        {
          intent_id: intentId,
          clause_id: newClause.id,
          document_type: finalDocType,
        },
        { onConflict: 'intent_id, document_type' }
      );

    if (ruleError) {
      return NextResponse.json({ error: 'Failed to create rule: ' + ruleError.message }, { status: 500 });
    }

    // Mark queue item as approved
    await docDb
      .from('learning_queue')
      .update({ status: 'approved' })
      .eq('id', queueItemId);

    return NextResponse.json({ success: true, clauseId: newClause.id, intentId });

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
