-- Document Studio: turn placeholder-only downloads into form-driven documents.
-- Keep the website renderer, form fields, and download source on one editable template.

DO $migration$
DECLARE
  doc RECORD;
  updated_body TEXT;
  updated_fields JSONB;
BEGIN
  FOR doc IN
    SELECT id, template_content, COALESCE(fields, '[]'::jsonb) AS fields
    FROM public.document_templates
    WHERE template_content ~ '{{[[:space:]]*(COMPANY_SECRETARY_NAME|CS_NAME)[[:space:]]*}}'
  LOOP
    updated_body := regexp_replace(
      doc.template_content,
      '({{[[:space:]]*(COMPANY_SECRETARY_NAME|CS_NAME)[[:space:]]*}}[[:space:]]*)Company Secretary\y',
      E'\\1{{CERTIFIER_DESIGNATION}}',
      'g'
    );
    updated_body := regexp_replace(
      updated_body,
      'Membership No\.[[:space:]]*:[[:space:]]*{{[[:space:]]*(CS_MEMBERSHIP_NO|MEMBERSHIP_NUMBER)[[:space:]]*}}',
      E'{{CERTIFIER_ID_LABEL}}: {{\\1}}',
      'g'
    );

    SELECT COALESCE(jsonb_agg(
      CASE
        WHEN upper(item->>'id') IN ('COMPANY_SECRETARY_NAME', 'CS_NAME') THEN
          item || jsonb_build_object('label', 'Certifying officer name', 'required', true)
        WHEN upper(item->>'id') IN ('CS_MEMBERSHIP_NO', 'MEMBERSHIP_NUMBER') THEN
          item || jsonb_build_object(
            'label', 'Certifying officer ID (membership number or DIN)',
            'help_text', 'Enter the Company Secretary membership number or the Director Identification Number, if applicable.'
          )
        ELSE item
      END
    ), '[]'::jsonb)
    INTO updated_fields
    FROM jsonb_array_elements(doc.fields) AS item;

    IF updated_body LIKE '%{{CERTIFIER_DESIGNATION}}%'
       AND NOT updated_fields @> '[{"id":"CERTIFIER_DESIGNATION"}]'::jsonb THEN
      updated_fields := updated_fields || jsonb_build_array(jsonb_build_object(
        'id', 'CERTIFIER_DESIGNATION',
        'label', 'Certifying officer role',
        'type', 'select',
        'required', true,
        'options', jsonb_build_array('Company Secretary', 'Director'),
        'help_text', 'Choose the person who will sign the certified copy.'
      ));
    END IF;

    UPDATE public.document_templates
    SET template_content = updated_body,
        fields = updated_fields,
        needs_reverification = true,
        reverification_notes = 'Certification blocks now allow a Company Secretary or Director to sign. Confirm document-specific execution requirements before publication.',
        updated_at = NOW()
    WHERE id = doc.id;
  END LOOP;
END;
$migration$;

-- The dividend provision is statutory and selected automatically from the dividend type.
UPDATE public.document_templates
SET fields = COALESCE((
      SELECT jsonb_agg(item)
      FROM jsonb_array_elements(COALESCE(fields, '[]'::jsonb)) AS item
      WHERE item->>'id' NOT IN ('SECTION_NUMBER', 'RESOLUTION_TYPE')
    ), '[]'::jsonb),
    template_content = replace(
      replace(
        replace(
          replace(template_content,
            'CIN: {{CIN}}',
            'CIN: {{CIN}}' || E'\n' || 'Registered Office: {{REGISTERED_OFFICE}}'),
          'FURTHER RESOLVED THAT the dividend shall be paid out of the profits of the Company available for distribution.',
          'FURTHER RESOLVED THAT the dividend, if declared by the members (or, in the case of an interim dividend, declared by the Board), shall be paid only out of profits lawfully available for distribution and subject to the applicable statutory conditions.'),
        'FURTHER RESOLVED THAT the dividend shall be paid to all the members whose names appear in the Register of Members / records of the Depositories as on the record date.',
        'FURTHER RESOLVED THAT entitlement shall be determined from the Register of Members / beneficial owners’ records as on the applicable record date or book-closure date, determined and notified in accordance with law, the Articles of Association and, where applicable, SEBI requirements.'),
      'FURTHER RESOLVED THAT the Company Secretary / CFO be and is hereby authorized to do all such acts, deeds and things as may be necessary to give effect to the above resolution including compliance with applicable provisions of the Income Tax Act, 1961 regarding TDS.',
      'FURTHER RESOLVED THAT the Company Secretary / Chief Financial Officer be and is hereby authorised to complete the payment and reporting steps required by the income-tax law applicable on the relevant date of credit or payment, and to maintain the supporting records.'),
    needs_reverification = true,
    reverification_notes = 'Section 123 is now inserted automatically as subsection 123(1) for final-dividend recommendations or 123(3) for interim dividends. Confirm financial eligibility, the Articles, dates, tax treatment and listed-company requirements before use.',
    updated_at = NOW()
WHERE slug = 'board-resolution-dividend';

UPDATE public.document_templates
SET fields = fields || jsonb_build_array(jsonb_build_object(
      'id', 'REGISTERED_OFFICE', 'label', 'Registered office address', 'type', 'textarea',
      'required', true, 'help_text', 'Enter the company’s current registered office address.'
    )),
    template_content = replace(
      template_content,
      'FURTHER RESOLVED THAT entitlement shall be determined from the Register of Members / beneficial owners’ records as on the applicable record date or book-closure date, determined and notified in accordance with law, the Articles of Association and, where applicable, SEBI requirements.',
      'FURTHER RESOLVED THAT entitlement shall be determined from the Register of Members / beneficial owners’ records as on the applicable record date or book-closure date, determined and notified in accordance with law, the Articles of Association and, where applicable, SEBI requirements.' || E'\n\n' ||
      'FURTHER RESOLVED THAT, upon declaration by the competent authority under law (the members for a final dividend, or the Board for an interim dividend), the amount shall be deposited in a separate account with a scheduled bank within five days under section 123(4) and paid within thirty days under section 127 of the Companies Act, 2013. Any amount remaining unpaid or unclaimed after that thirty-day period shall be transferred to the Unpaid Dividend Account within the further period required by section 124(1). Amounts remaining unclaimed for the statutory period shall be dealt with under section 125 and the applicable rules.'
    ),
    updated_at = NOW()
WHERE slug = 'board-resolution-dividend'
  AND NOT fields @> '[{"id":"REGISTERED_OFFICE"}]'::jsonb;

-- Replace the lease template's old 1961-only TDS options and its obsolete ₹2.4 lakh/year claim.
UPDATE public.document_templates
SET fields = (
      SELECT jsonb_agg(
        CASE WHEN item->>'id' = 'TDS_CLAUSE' THEN
          jsonb_set(item, '{options}', jsonb_build_array(
            'TDS APPLICABLE WHERE REQUIRED: Deduct and report tax under the income-tax law in force on the earlier of credit or payment. For events before 1 April 2026, check the applicable Income-tax Act, 1961 provisions; for events on or after 1 April 2026, check the Income-tax Act, 2025 and the applicable table item under section 393. Confirm payer category, threshold, rate and filing mode for the transaction date.',
            'NO TDS ON CURRENT FACTS: The parties record that no withholding is currently required based on the stated rent, payer status and law applicable on the relevant date. Reassess if the rent, payer category or law changes.'
          ), true)
        ELSE item END
      )
      FROM jsonb_array_elements(COALESCE(fields, '[]'::jsonb)) AS item
    ),
    regulation_reference = 'Transfer of Property Act, 1882 (sections 105–117); Registration Act, 1908 (section 17); Indian Contract Act, 1872; withholding under the Income-tax Act applicable on the credit/payment date (Income-tax Act, 2025 section 393 from 1 April 2026, subject to its tables and rules)',
    needs_reverification = true,
    reverification_notes = 'Updated TDS wording for the Income-tax Act, 2025 commencement on 1 April 2026; verify the applicable table, threshold, rate, payer class, registration and state stamp law for each transaction.',
    updated_at = NOW()
WHERE slug = 'lease-agreement';

UPDATE public.document_templates
SET regulation_reference = 'Indian Contract Act, 1872; Specific Relief Act, 1963; withholding under the income-tax law applicable on the credit/payment date (Income-tax Act, 2025 section 393 from 1 April 2026, subject to applicable tables and rules)',
    needs_reverification = true,
    reverification_notes = 'Updated the tax-law reference for the Income-tax Act, 2025 transition. Check the service classification, payer status and applicable table item for each engagement.',
    updated_at = NOW()
WHERE slug = 'consultancy-agreement';

UPDATE public.document_templates
SET regulation_reference = 'Indian Partnership Act, 1932; partner remuneration and tax treatment under the income-tax law applicable to the relevant tax year',
    needs_reverification = true,
    reverification_notes = 'Removed the superseded Income-tax Act, 1961 section 40(b) reference as a current-law citation. Confirm the applicable tax-year provisions and partnership terms before use.',
    updated_at = NOW()
WHERE slug = 'partnership-deed';

-- Keep the dedicated public dividend URL and its admin metadata aligned with the same DB template.
UPDATE public.site_settings AS alias
SET value = jsonb_set(
      jsonb_set(COALESCE(NULLIF(alias.value, '')::jsonb, '{}'::jsonb), '{body}', to_jsonb(source.template_content), true),
      '{fields}', source.fields, true
    )::text,
    updated_at = NOW()
FROM public.document_templates AS source
WHERE alias.key = 'doc_meta:board-resolution-for-dividend-declaration'
  AND source.slug = 'board-resolution-dividend';

-- Refresh template page caches after deployment.
NOTIFY pgrst, 'reload schema';
