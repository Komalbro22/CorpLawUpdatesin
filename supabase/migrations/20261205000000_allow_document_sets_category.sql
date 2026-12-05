-- Allow 'document_sets', 'banking_finance', and 'real_estate' in document_templates.category
ALTER TABLE public.document_templates
  DROP CONSTRAINT IF EXISTS document_templates_category_check;

ALTER TABLE public.document_templates
  ADD CONSTRAINT document_templates_category_check CHECK (
    category IN (
      'board_resolution',
      'shareholders_meeting',
      'agreements',
      'appointments',
      'mca_forms',
      'notices',
      'commercial_contracts',
      'company_drafts',
      'document_sets',
      'banking_finance',
      'real_estate'
    )
  );
