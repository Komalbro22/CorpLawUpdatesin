import {
  Document,
  Paragraph,
  TextRun,
  AlignmentType,
  Footer,
  Packer,
  HeadingLevel,
} from 'docx'
import { jsPDF } from 'jspdf'
import { renderDocumentToPlainText } from '@/lib/documents/placeholder-renderer'

const FONT_FAMILY = 'Bookman Old Style'
const SIZE_TITLE = 28 // 14pt
const SIZE_BODY = 24 // 12pt
const SIZE_FOOTNOTE = 18 // 9pt
const LINE_SPACING = 360 // 1.5 spacing
const MARGIN_DXA = 1440 // 1 inch

export interface PrintableUnifiedDoc {
  slug: string
  title: string
  version: string
  law_as_at: string
  governing_section?: string | null
  body: string
}

export function buildDocumentFooterStamp(
  title: string,
  version: string,
  lawAsAt: string
): string {
  const cleanTitle = (title || 'Document').trim()
  const cleanVersion = (version || 'v1.0').trim()
  const cleanLawDate = (lawAsAt || 'date not specified').trim()
  return `CorpLawUpdates.in | ${cleanTitle} ${cleanVersion} | Law as at ${cleanLawDate} | Draft template for reference — get it reviewed by your company secretary before use or filing.`
}

export function htmlToPlainFormatText(raw: string): string {
  if (!raw) return ''
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function sanitizeXmlText(text: string): string {
  return String(text || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
}

export async function compileUnifiedDocumentDocx(
  doc: PrintableUnifiedDoc
): Promise<Buffer> {
  const footerStamp = buildDocumentFooterStamp(doc.title, doc.version, doc.law_as_at)
  const plainBody = renderDocumentToPlainText(doc.body || '')
  const children: Paragraph[] = []

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 180 },
      heading: HeadingLevel.HEADING_1,
      children: [
        new TextRun({
          text: sanitizeXmlText(doc.title).toUpperCase(),
          bold: true,
          size: SIZE_TITLE,
          font: FONT_FAMILY,
        }),
      ],
    })
  )

  if (doc.governing_section) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 280 },
        children: [
          new TextRun({
            text: sanitizeXmlText(`${doc.governing_section} • ${doc.version || 'v1.0'}`),
            size: SIZE_FOOTNOTE,
            font: FONT_FAMILY,
            color: '555555',
            italics: true,
          }),
        ],
      })
    )
  }

  const paragraphs = plainBody.split(/\n\n+/)
  for (const pText of paragraphs) {
    const trimmed = sanitizeXmlText(pText)
    if (!trimmed) continue

    const lines = trimmed.split('\n')
    const runs: TextRun[] = lines.map(
      (line, idx) =>
        new TextRun({
          text: line,
          size: SIZE_BODY,
          font: FONT_FAMILY,
          break: idx > 0 ? 1 : 0,
        })
    )

    children.push(
      new Paragraph({
        spacing: { after: 180, line: LINE_SPACING },
        children: runs,
      })
    )
  }

  const wordDoc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: MARGIN_DXA,
              bottom: MARGIN_DXA,
              left: MARGIN_DXA,
              right: MARGIN_DXA,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: sanitizeXmlText(footerStamp),
                    size: 16,
                    font: FONT_FAMILY,
                    color: '666666',
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  })

  return Buffer.from(await Packer.toBuffer(wordDoc))
}

export async function compileUnifiedDocumentPdf(
  doc: PrintableUnifiedDoc
): Promise<Buffer> {
  const footerStamp = buildDocumentFooterStamp(doc.title, doc.version, doc.law_as_at)
  const plainBody = renderDocumentToPlainText(doc.body || '')
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' })

  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const margin = 52
  const maxWidth = pageWidth - margin * 2
  let y = 58

  pdf.setFont('times', 'bold')
  pdf.setFontSize(14)
  const titleLines = pdf.splitTextToSize(doc.title.toUpperCase(), maxWidth)
  pdf.text(titleLines, pageWidth / 2, y, { align: 'center' })
  y += titleLines.length * 18 + 6

  if (doc.governing_section) {
    pdf.setFont('times', 'italic')
    pdf.setFontSize(10)
    pdf.setTextColor(90, 90, 90)
    pdf.text(`${doc.governing_section} • ${doc.version || 'v1.0'}`, pageWidth / 2, y, {
      align: 'center',
    })
    y += 22
  }

  pdf.setFont('times', 'normal')
  pdf.setFontSize(11)
  pdf.setTextColor(20, 20, 20)

  const lines = pdf.splitTextToSize(plainBody || doc.title, maxWidth)
  for (const line of lines) {
    if (y > pageHeight - 65) {
      pdf.addPage()
      y = 54
    }
    pdf.text(line, margin, y)
    y += 16
  }

  const totalPages = pdf.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p)
    pdf.setFont('times', 'italic')
    pdf.setFontSize(8)
    pdf.setTextColor(110, 110, 110)
    const stampLines = pdf.splitTextToSize(footerStamp, maxWidth)
    pdf.text(stampLines, pageWidth / 2, pageHeight - 30, { align: 'center' })
  }

  return Buffer.from(pdf.output('arraybuffer'))
}
