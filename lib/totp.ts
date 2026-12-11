import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'crypto'
import type { AdminRole } from './utils'

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const BACKUP_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // Excludes 0, O, 1, I, L
const TOTP_PERIOD_SECONDS = 30
const TOTP_DIGITS = 6
const PENDING_TTL_MS = 5 * 60 * 1000 // 5 minutes

function getRequiredSalt(): string {
  const salt = process.env.ADMIN_SECRET_SALT
  if (!salt) {
    throw new Error('ADMIN_SECRET_SALT must be configured')
  }
  return salt
}

function getEncryptionKey(): Buffer {
  return scryptSync(getRequiredSalt(), 'corplawupdates:totp:v1', 32)
}

function getPendingSigningKey(): string {
  const adminPassword = process.env.ADMIN_PASSWORD
  const adminSalt = getRequiredSalt()
  if (!adminPassword) {
    throw new Error('ADMIN_PASSWORD must be configured')
  }
  return `${adminPassword}:${adminSalt}:totp_pending`
}

export function base32Encode(buffer: Buffer): string {
  let bits = 0
  let value = 0
  let output = ''

  for (const byte of buffer) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31]
  }
  return output
}

export function base32Decode(input: string): Buffer {
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, '')
  let bits = 0
  let value = 0
  const bytes: number[] = []

  for (const char of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(char)
    if (idx === -1) continue
    value = (value << 5) | idx
    bits += 5
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  return Buffer.from(bytes)
}

export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20)) // 160-bit secret -> 32 Base32 chars
}

export function buildOtpAuthUri(secret: string, role: AdminRole): string {
  const label = encodeURIComponent(`CorpLawUpdates:${role}`)
  const issuer = encodeURIComponent('CorpLawUpdates')
  return `otpauth://totp/${label}?secret=${encodeURIComponent(secret)}&issuer=${issuer}&algorithm=SHA1&digits=${TOTP_DIGITS}&period=${TOTP_PERIOD_SECONDS}`
}

function computeHotp(secretBuffer: Buffer, counter: number): string {
  const counterBuf = Buffer.alloc(8)
  counterBuf.writeBigUInt64BE(BigInt(counter))
  const hmac = createHmac('sha1', secretBuffer).update(counterBuf).digest()
  const offset = hmac[hmac.length - 1] & 0x0f
  const codeInt =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff)
  return String(codeInt % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, '0')
}

export function verifyTotpCode(
  secretBase32: string,
  rawCode: string,
  lastUsedStep?: number | null
): { valid: true; step: number } | { valid: false; reason: 'invalid' | 'replayed' } {
  const cleaned = rawCode.replace(/[\s-]/g, '')
  if (!/^\d{6}$/.test(cleaned)) {
    return { valid: false, reason: 'invalid' }
  }

  const secretBuf = base32Decode(secretBase32)
  if (secretBuf.length === 0) {
    return { valid: false, reason: 'invalid' }
  }

  const currentStep = Math.floor(Date.now() / (TOTP_PERIOD_SECONDS * 1000))
  const inputBuf = Buffer.from(cleaned, 'utf8')

  let matchedStep: number | null = null
  for (const offset of [-1, 0, 1]) {
    const candidateStep = currentStep + offset
    if (candidateStep < 0) continue
    const expected = computeHotp(secretBuf, candidateStep)
    const expectedBuf = Buffer.from(expected, 'utf8')
    if (expectedBuf.length === inputBuf.length && timingSafeEqual(expectedBuf, inputBuf)) {
      matchedStep = candidateStep
      break
    }
  }

  if (matchedStep === null) {
    return { valid: false, reason: 'invalid' }
  }

  if (typeof lastUsedStep === 'number' && matchedStep <= lastUsedStep) {
    return { valid: false, reason: 'replayed' }
  }

  return { valid: true, step: matchedStep }
}

export function encryptSecret(plainSecret: string): string {
  const key = getEncryptionKey()
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(plainSecret, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`
}

export function decryptSecret(payload: string): string {
  const parts = payload.split(':')
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Unsupported encrypted secret format')
  }
  const [, ivHex, tagHex, dataHex] = parts
  const key = getEncryptionKey()
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'))
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'))
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ])
  return decrypted.toString('utf8')
}

export function generateBackupCodes(count = 10): { plainCodes: string[]; hashedCodes: string[] } {
  const plainCodes: string[] = []
  const hashedCodes: string[] = []

  for (let i = 0; i < count; i++) {
    const bytes = randomBytes(8)
    let raw = ''
    for (let j = 0; j < 8; j++) {
      raw += BACKUP_ALPHABET[bytes[j] % BACKUP_ALPHABET.length]
    }
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4)}`
    plainCodes.push(formatted)
    hashedCodes.push(hashBackupCode(formatted))
  }

  return { plainCodes, hashedCodes }
}

export function hashBackupCode(rawCode: string): string {
  const normalized = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return createHmac('sha256', getRequiredSalt()).update(`backup:${normalized}`).digest('hex')
}

export interface Pending2faPayload {
  role: AdminRole
  jti: string
  purpose: 'totp_pending'
  exp: number
}

export function createPending2faToken(role: AdminRole): { token: string; jti: string; expiresAtIso: string } {
  const jti = randomUUID()
  const exp = Date.now() + PENDING_TTL_MS
  const payload: Pending2faPayload = {
    role,
    jti,
    purpose: 'totp_pending',
    exp,
  }
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64')
  const signature = createHmac('sha256', getPendingSigningKey())
    .update(payloadB64)
    .digest('hex')

  return {
    token: `${payloadB64}.${signature}`,
    jti,
    expiresAtIso: new Date(exp).toISOString(),
  }
}

export function verifyPending2faToken(token: string): Pending2faPayload | null {
  const parts = token.split('.')
  if (parts.length !== 2) return null

  const [payloadB64, signature] = parts
  let expectedSignature: string
  try {
    expectedSignature = createHmac('sha256', getPendingSigningKey())
      .update(payloadB64)
      .digest('hex')
  } catch {
    return null
  }

  try {
    const sigBuf = Buffer.from(signature, 'hex')
    const expBuf = Buffer.from(expectedSignature, 'hex')
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      return null
    }
  } catch {
    return null
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64').toString('utf8')) as Pending2faPayload
    if (
      parsed.purpose !== 'totp_pending' ||
      (parsed.role !== 'admin' && parsed.role !== 'editor') ||
      typeof parsed.jti !== 'string' ||
      !parsed.exp ||
      Date.now() > parsed.exp
    ) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}
