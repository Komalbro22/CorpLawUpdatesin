import dns from 'node:dns/promises'
import net from 'node:net'

/**
 * Shared security helpers for upload validation, SSRF checks,
 * PostgREST filter sanitization, storage path validation, and CSV escaping.
 */

export interface DetectedImageType {
  mime: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif'
  ext: 'jpg' | 'png' | 'webp' | 'gif'
}

/**
 * Detects actual image format from file magic bytes rather than trusting client MIME/extension.
 */
export function detectImageMagicBytes(buffer: Buffer): DetectedImageType | null {
  if (!buffer || buffer.length < 12) return null

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' }
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' }
  }

  // GIF: GIF87a or GIF89a
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return { mime: 'image/gif', ext: 'gif' }
  }

  // WebP: RIFF....WEBP
  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' }
  }

  return null
}

/**
 * Validates PDF magic header (%PDF-).
 */
export function isPdfBuffer(buffer: Buffer): boolean {
  if (!buffer || buffer.length < 5) return false
  // Allow optional leading whitespace/BOM before %PDF-
  const header = buffer.subarray(0, 16).toString('ascii')
  return header.includes('%PDF-')
}

/**
 * Validates DOCX / ZIP magic header (PK\x03\x04).
 */
export function isDocxZipBuffer(buffer: Buffer): boolean {
  if (!buffer || buffer.length < 4) return false
  return buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04
}

/**
 * Strips PostgREST `.or()` filter syntax delimiters so user search/filter strings
 * cannot alter predicate logic.
 */
export function sanitizePostgrestFilter(value: string): string {
  return value.replace(/[(),*:\\"'\0]/g, ' ').replace(/\s+/g, ' ').trim()
}

/**
 * Validates storage object path segments against directory traversal.
 */
export function isSafeStoragePath(filePath: string): boolean {
  if (!filePath || filePath.startsWith('/') || filePath.includes('\\') || filePath.includes('\0')) {
    return false
  }
  const segments = filePath.split('/')
  return segments.every(
    (seg) => seg.length > 0 && seg !== '.' && seg !== '..' && /^[a-zA-Z0-9._-]+$/.test(seg)
  )
}

/**
 * Escapes CSV cell values per RFC 4180 and neutralizes spreadsheet formula injection (CWE-1236).
 */
export function sanitizeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '""'
  const raw = String(val)
  const escaped = raw.replace(/"/g, '""')
  if (/^[=+\-@\t\r]/.test(escaped)) {
    return `"\t${escaped}"`
  }
  return `"${escaped}"`
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.').map((p) => Number(p))
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0
}

/**
 * Returns true if an IPv4 or IPv6 address is loopback, private, link-local,
 * CGNAT, ULA, multicast, or unspecified.
 */
export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase()
  if (!ip) return true

  // Handle IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (ip.startsWith('::ffff:')) {
    const mapped = ip.slice(7)
    if (net.isIPv4(mapped)) {
      return isPrivateOrReservedIp(mapped)
    }
    const hexParts = mapped.split(':')
    if (hexParts.length === 2) {
      const hi = parseInt(hexParts[0], 16)
      const lo = parseInt(hexParts[1], 16)
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`
        return isPrivateOrReservedIp(ipv4)
      }
    }
    return true
  }

  if (net.isIPv4(ip)) {
    const num = ipv4ToInt(ip)
    if (num === null) return true
    const inRange = (start: string, maskBits: number) => {
      const startInt = ipv4ToInt(start)!
      const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0
      return (num & mask) === (startInt & mask)
    }
    return (
      inRange('0.0.0.0', 8) ||       // "This" network
      inRange('10.0.0.0', 8) ||      // RFC 1918
      inRange('100.64.0.0', 10) ||   // CGNAT
      inRange('127.0.0.0', 8) ||     // Loopback
      inRange('169.254.0.0', 16) ||  // Link-local / Cloud metadata
      inRange('172.16.0.0', 12) ||   // RFC 1918
      inRange('192.0.0.0', 24) ||    // IETF protocol assignments
      inRange('192.0.2.0', 24) ||    // TEST-NET-1
      inRange('192.168.0.0', 16) ||  // RFC 1918
      inRange('198.18.0.0', 15) ||   // Benchmarking
      inRange('198.51.100.0', 24) || // TEST-NET-2
      inRange('203.0.113.0', 24) ||  // TEST-NET-3
      inRange('224.0.0.0', 4) ||     // Multicast
      inRange('240.0.0.0', 4)        // Reserved / Broadcast
    )
  }

  if (net.isIPv6(ip)) {
    const bare = ip.split('%')[0]
    if (bare === '::' || bare === '::1') return true
    if (bare.startsWith('fc') || bare.startsWith('fd')) return true // ULA fc00::/7
    if (bare.startsWith('fe8') || bare.startsWith('fe9') || bare.startsWith('fea') || bare.startsWith('feb')) {
      return true // Link-local fe80::/10
    }
    if (bare.startsWith('ff')) return true // Multicast ff00::/8
    return false
  }

  return true
}

/**
 * Validates an external URL against SSRF by checking protocol, hostname,
 * and resolving all DNS A/AAAA records to block private/internal IPs.
 */
export async function validateExternalUrlWithDns(
  urlString: string
): Promise<{ ok: true; url: URL } | { ok: false; reason: string }> {
  let parsed: URL
  try {
    parsed = new URL(urlString)
  } catch {
    return { ok: false, reason: 'Invalid URL' }
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Invalid protocol' }
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.lan') ||
    hostname.endsWith('.localhost')
  ) {
    return { ok: false, reason: 'Blocked internal hostname' }
  }

  // Reject non-dotted integer/hex/octal IP literals (e.g. 2130706433, 0x7f000001)
  if (/^(0x[0-9a-f]+|\d+)$/i.test(hostname)) {
    return { ok: false, reason: 'Blocked numeric IP literal' }
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      return { ok: false, reason: 'Blocked private/reserved IP' }
    }
    return { ok: true, url: parsed }
  }

  try {
    const records = await dns.lookup(hostname, { all: true })
    if (!records || records.length === 0) {
      return { ok: false, reason: 'DNS resolution returned no records' }
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return { ok: false, reason: `Resolved to blocked IP ${rec.address}` }
      }
    }
    return { ok: true, url: parsed }
  } catch {
    return { ok: false, reason: 'DNS resolution failed' }
  }
}
