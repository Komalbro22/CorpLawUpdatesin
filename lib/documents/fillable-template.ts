export interface FillableTemplateField {
  id: string
  label: string
  type: 'text' | 'textarea' | 'date' | 'select'
  placeholder?: string
  required: boolean
  help_text?: string
  options?: string[] | string
  pattern?: string
}

const CERTIFIER_NAME = /{{\s*(COMPANY_SECRETARY_NAME|CS_NAME)\s*}}/i

/** Make the certification block selectable while leaving operative legal text untouched. */
export function prepareSignerRoleTemplate(body: string): string {
  return String(body || '')
    .replace(/({{\s*(?:COMPANY_SECRETARY_NAME|CS_NAME)\s*}}[\t ]*\r?\n[\t ]*)Company Secretary\b/g, '$1{{CERTIFIER_DESIGNATION}}')
    .replace(/Membership No\.\s*:\s*{{\s*(CS_MEMBERSHIP_NO|MEMBERSHIP_NUMBER)\s*}}/g, '{{CERTIFIER_ID_LABEL}}: {{$1}}')
}

export function getFillableTemplateFields(body: string, fields: FillableTemplateField[]): FillableTemplateField[] {
  const prepared = prepareSignerRoleTemplate(body)
  const next = Array.isArray(fields) ? fields.map(field => ({ ...field })) : []
  const nameMatch = prepared.match(CERTIFIER_NAME)
  if (prepared.includes('{{CERTIFIER_DESIGNATION}}') && nameMatch) {
    const nameId = nameMatch[1].toUpperCase()
    const nameField = next.find(field => field.id.toUpperCase() === nameId)
    if (nameField) {
      nameField.label = 'Certifying officer name'
      nameField.required = true
    }
    if (!next.some(field => field.id === 'CERTIFIER_DESIGNATION')) {
      next.push({
        id: 'CERTIFIER_DESIGNATION',
        label: 'Certifying officer role',
        type: 'select',
        required: true,
        options: ['Company Secretary', 'Director'],
        help_text: 'Choose the person who will sign the certified copy.',
      })
    }
    for (const field of next) {
      if (['CS_MEMBERSHIP_NO', 'MEMBERSHIP_NUMBER'].includes(field.id.toUpperCase())) {
        field.label = 'Certifying officer ID (membership number or DIN)'
        field.help_text = 'Enter the Company Secretary membership number or the Director Identification Number, if applicable.'
      }
    }
  }
  return next
}
