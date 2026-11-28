import DOMPurify from 'dompurify'
import sanitizeHtmlLib from 'sanitize-html'

const ALLOWED_TAGS = [
  'p', 'br', 'strong', 'em', 'b', 'i', 'u', 's', 'del', 'ins', 'sub', 'sup',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li', 'a', 'img', 'table',
  'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
  'div', 'span', 'blockquote', 'code', 'pre', 'hr',
  'section', 'article', 'header', 'footer', 'nav', 'aside', 'main',
  'figure', 'figcaption', 'details', 'summary', 'mark', 'small', 'center',
  // SVG elements for inline charts, badges, and visual diagrams (no <foreignObject> or <use>)
  'svg', 'path', 'g', 'rect', 'circle', 'ellipse', 'polyline',
  'polygon', 'line', 'text', 'tspan', 'defs', 'marker',
  'lineargradient', 'radialgradient', 'linearGradient', 'radialGradient', 'stop',
  'filter', 'feDropShadow', 'fedropshadow', 'feGaussianBlur', 'fegaussianblur',
  'clippath', 'clipPath', 'mask'
]

const ALLOWED_ATTR = [
  'alt', 'title', 'class', 'style', 'id', 'target', 'rel',
  'width', 'height', 'border', 'align', 'valign',
  'cellpadding', 'cellspacing', 'colspan', 'rowspan',
  'bgcolor', 'color', 'loading', 'open',
  // SVG attributes
  'viewbox', 'viewBox', 'fill', 'stroke', 'stroke-width',
  'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'd', 'cx', 'cy',
  'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'points',
  'transform', 'xmlns', 'aria-hidden', 'aria-label', 'role',
  'font-size', 'font-weight', 'font-family', 'text-anchor', 'letter-spacing',
  'stop-color', 'stop-opacity', 'offset', 'opacity',
  'marker-end', 'marker-start', 'marker-mid',
  'markerWidth', 'markerHeight', 'markerwidth', 'markerheight', 'refX', 'refY', 'refx', 'refy', 'orient',
  'stdDeviation', 'stddeviation', 'dx', 'dy', 'flood-color', 'flood-opacity'
]

// Server & Client html sanitizer preserving custom inline CSS styles, fonts, SVGs & charts
// Uses sanitizeHtmlLib uniformly on both SSR and Client to guarantee 100% hydration matching (prevents React Error #418)
const SANITIZE_OPTIONS: sanitizeHtmlLib.IOptions = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: {
    '*': ALLOWED_ATTR,
    'a': ['href', 'target', 'rel', 'title', 'class', 'style', 'id'],
    'img': ['src', 'alt', 'title', 'width', 'height', 'class', 'style', 'id', 'loading'],
    'table': ['style', 'class', 'id', 'width', 'height', 'border', 'cellpadding', 'cellspacing'],
    'td': ['style', 'class', 'id', 'width', 'height', 'border', 'colspan', 'rowspan', 'align', 'valign'],
    'th': ['style', 'class', 'id', 'width', 'height', 'border', 'colspan', 'rowspan', 'align', 'valign'],
  },
  allowedStyles: {
    '*': {
      'color': [/^\s*[\s\S]+$/],
      'background': [/^\s*[\s\S]+$/],
      'background-color': [/^\s*[\s\S]+$/],
      'background-image': [/^\s*[\s\S]+$/],
      'border': [/^\s*[\s\S]+$/],
      'border-left': [/^\s*[\s\S]+$/],
      'border-right': [/^\s*[\s\S]+$/],
      'border-top': [/^\s*[\s\S]+$/],
      'border-bottom': [/^\s*[\s\S]+$/],
      'border-color': [/^\s*[\s\S]+$/],
      'border-radius': [/^\s*[\s\S]+$/],
      'border-style': [/^\s*[\s\S]+$/],
      'border-width': [/^\s*[\s\S]+$/],
      'font-size': [/^\s*[\s\S]+$/],
      'font-weight': [/^\s*[\s\S]+$/],
      'font-family': [/^\s*[\s\S]+$/],
      'font-style': [/^\s*[\s\S]+$/],
      'line-height': [/^\s*[\s\S]+$/],
      'margin': [/^\s*[\s\S]+$/],
      'margin-top': [/^\s*[\s\S]+$/],
      'margin-bottom': [/^\s*[\s\S]+$/],
      'margin-left': [/^\s*[\s\S]+$/],
      'margin-right': [/^\s*[\s\S]+$/],
      'padding': [/^\s*[\s\S]+$/],
      'padding-top': [/^\s*[\s\S]+$/],
      'padding-bottom': [/^\s*[\s\S]+$/],
      'padding-left': [/^\s*[\s\S]+$/],
      'padding-right': [/^\s*[\s\S]+$/],
      'display': [/^\s*[\s\S]+$/],
      'text-align': [/^\s*[\s\S]+$/],
      'text-decoration': [/^\s*[\s\S]+$/],
      'text-transform': [/^\s*[\s\S]+$/],
      'width': [/^\s*[\s\S]+$/],
      'max-width': [/^\s*[\s\S]+$/],
      'min-width': [/^\s*[\s\S]+$/],
      'height': [/^\s*[\s\S]+$/],
      'max-height': [/^\s*[\s\S]+$/],
      'min-height': [/^\s*[\s\S]+$/],
      'box-shadow': [/^\s*[\s\S]+$/],
      'flex': [/^\s*[\s\S]+$/],
      'flex-direction': [/^\s*[\s\S]+$/],
      'align-items': [/^\s*[\s\S]+$/],
      'justify-content': [/^\s*[\s\S]+$/],
      'grid': [/^\s*[\s\S]+$/],
      'gap': [/^\s*[\s\S]+$/],
      'vertical-align': [/^\s*[\s\S]+$/],
      'overflow': [/^\s*[\s\S]+$/],
      'overflow-x': [/^\s*[\s\S]+$/],
      'overflow-y': [/^\s*[\s\S]+$/],
      'position': [/^\s*[\s\S]+$/],
      'opacity': [/^\s*[\s\S]+$/],
      'border-collapse': [/^\s*[\s\S]+$/],
      'border-spacing': [/^\s*[\s\S]+$/],
      'box-sizing': [/^\s*[\s\S]+$/],
      'letter-spacing': [/^\s*[\s\S]+$/],
      'white-space': [/^\s*[\s\S]+$/],
      'word-break': [/^\s*[\s\S]+$/],
      'word-wrap': [/^\s*[\s\S]+$/],
      'overflow-wrap': [/^\s*[\s\S]+$/],
      '-webkit-font-smoothing': [/^\s*[\s\S]+$/],
      'list-style': [/^\s*[\s\S]+$/],
      'list-style-type': [/^\s*[\s\S]+$/],
    }
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  disallowedTagsMode: 'discard',
  nonTextTags: ['script', 'style', 'textarea', 'option'],
  allowVulnerableTags: false,
  transformTags: {
    'a': (tagName, attribs) => {
      if (attribs.href) attribs.href = attribs.href.trim();
      return { tagName, attribs };
    },
    'img': (tagName, attribs) => {
      if (attribs.src) attribs.src = attribs.src.trim();
      return { tagName, attribs };
    }
  }
}

const NEWSLETTER_SANITIZE_OPTIONS: sanitizeHtmlLib.IOptions = {
  allowedTags: [
    'p', 'br', 'strong', 'em', 'b', 'i', 'u', 's',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'ul', 'ol', 'li', 'a', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
    'hr', 'blockquote', 'code', 'pre', 'div', 'span', 'img', 'center', 'small',
  ],
  allowedAttributes: {
    'a': ['href', 'style', 'target', 'rel', 'class'],
    'img': ['src', 'alt', 'width', 'height', 'style', 'class'],
    'table': ['style', 'width', 'border', 'class', 'cellpadding', 'cellspacing', 'align'],
    'td': ['style', 'width', 'class', 'colspan', 'rowspan', 'align', 'valign'],
    'th': ['style', 'width', 'class', 'colspan', 'rowspan', 'align', 'valign'],
    '*': ['style', 'class', 'id'],
  },
  allowedStyles: SANITIZE_OPTIONS.allowedStyles,
  allowedSchemes: ['http', 'https', 'mailto'],
  allowProtocolRelative: false,
  disallowedTagsMode: 'discard',
  nonTextTags: ['script', 'style', 'textarea', 'option'],
  allowVulnerableTags: false,
}

export function escapeHtml(str: string): string {
  if (!str) return ''
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function sanitizeNewsletterHtml(html: string): string {
  if (!html) return ''
  return sanitizeHtmlLib(html, NEWSLETTER_SANITIZE_OPTIONS)
}

export function sanitizeHtml(html: string): string {
  if (!html) return ''
  void DOMPurify
  return sanitizeHtmlLib(html, SANITIZE_OPTIONS)
}

export function stripHtml(html: string): string {
  return html ? html.replace(/<[^>]*>/g, '').trim() : ''
}
