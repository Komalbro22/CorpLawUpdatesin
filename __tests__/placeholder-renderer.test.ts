import {
  protectPlaceholders,
  renderDocumentMarkdownToHtml,
  renderDocumentToPlainText,
} from '@/lib/documents/placeholder-renderer'

describe('Shared Document Placeholder Renderer', () => {
  it('protects multi-underscore {{TOKEN_NAME_HERE}} from Markdown italics corruption', () => {
    const input = 'Account {{BANK_ACCOUNT_TYPE_NAME}} held by {{AUTHORIZED_SIGNATORY_NAME}}.'
    const html = renderDocumentMarkdownToHtml(input, { highlightPlaceholders: false })

    expect(html).not.toContain('<em>')
    expect(html).toContain('{{BANK_ACCOUNT_TYPE_NAME}}')
    expect(html).toContain('{{AUTHORIZED_SIGNATORY_NAME}}')
  })

  it('normalizes legacy corrupted {{ACCOUNT*TYPE}} tokens back to underscores', () => {
    const { tokens } = protectPlaceholders('Type: {{ACCOUNT*TYPE}}')
    expect(tokens).toEqual(['{{ACCOUNT_TYPE}}'])

    const plain = renderDocumentToPlainText('**Resolved** that {{ACCOUNT*TYPE}} is opened.')
    expect(plain).toBe('Resolved that {{ACCOUNT_TYPE}} is opened.')
  })

  it('preserves blank fill-in lines like [____________________] without turning them into <hr>/<em>', () => {
    const input = 'CIN: [____________________] and Folio: ____'
    const html = renderDocumentMarkdownToHtml(input, { highlightPlaceholders: false })
    expect(html).toContain('[____________________]')
    expect(html).not.toContain('<hr')
    expect(renderDocumentToPlainText(input)).toBe(input)
  })

  it('renders highlighted fillable badges when highlightPlaceholders=true', () => {
    const html = renderDocumentMarkdownToHtml('Company: {{COMPANY_NAME}}', {
      highlightPlaceholders: true,
    })
    expect(html).toContain('data-placeholder="COMPANY_NAME"')
    expect(html).toContain('[COMPANY NAME]')
  })

  it('preserves {{A_B_C_D}} inside Markdown tables and lists without italics corruption', () => {
    const input = [
      '| Field | Value |',
      '| --- | --- |',
      '| Director | {{A_B_C_D}} |',
      '',
      '- Item 1: {{FIRST_DIRECTOR_DIN}}',
      '1. Item 2: {{SECOND_DIRECTOR_PAN_NO}}',
    ].join('\n')

    const html = renderDocumentMarkdownToHtml(input, { highlightPlaceholders: false })
    expect(html).not.toContain('<em>')
    expect(html).toContain('{{A_B_C_D}}')
    expect(html).toContain('{{FIRST_DIRECTOR_DIN}}')
    expect(html).toContain('{{SECOND_DIRECTOR_PAN_NO}}')

    const plain = renderDocumentToPlainText(input)
    expect(plain).toContain('{{A_B_C_D}}')
    expect(plain).toContain('{{FIRST_DIRECTOR_DIN}}')
    expect(plain).toContain('{{SECOND_DIRECTOR_PAN_NO}}')
  })

  it('preserves tokens immediately adjacent to **bold** and *italic* formatting', () => {
    const input = '**{{A_B_C_D}}** and *{{X_Y_Z_W}}* and **Prefix {{INNER_KEY_VAL}}**'
    const html = renderDocumentMarkdownToHtml(input, { highlightPlaceholders: false })

    expect(html).toContain('<strong>{{A_B_C_D}}</strong>')
    expect(html).toContain('<em>{{X_Y_Z_W}}</em>')
    expect(html).toContain('<strong>Prefix {{INNER_KEY_VAL}}</strong>')

    const plain = renderDocumentToPlainText(input)
    expect(plain).toBe('{{A_B_C_D}} and {{X_Y_Z_W}} and Prefix {{INNER_KEY_VAL}}')
  })
})
