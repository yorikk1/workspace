import type { AppBindings } from '../types'

const SESSION_TTL_SECONDS = 60 * 60 * 24 // 24 horas
const encoder = new TextEncoder()

interface SessionPayload {
  userId: number
  exp: number
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(value: string): Uint8Array | null {
  try {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4)
    const binary = atob(padded)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
    return bytes
  } catch {
    return null
  }
}

/**
 * Comparação em tempo constante usando SHA-256 + timingSafeEqual.
 * Evita vazamento de tamanho ou conteúdo por análise de tempo.
 */
export async function constantTimeEqual(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b))
  ])
  return crypto.subtle.timingSafeEqual(hashA, hashB)
}

async function signPayload(payloadB64: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64))
  return toBase64Url(new Uint8Array(signature))
}

export function getSessionSecret(env: AppBindings): string {
  return env.SESSION_SECRET?.trim() || env.GITHUB_CLIENT_SECRET
}

export async function createSessionToken(
  userId: number,
  secret: string,
  ttlSeconds = SESSION_TTL_SECONDS
): Promise<string> {
  const payload: SessionPayload = {
    userId,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds
  }
  const payloadB64 = toBase64Url(encoder.encode(JSON.stringify(payload)))
  const signature = await signPayload(payloadB64, secret)
  return `${payloadB64}.${signature}`
}

export async function verifySessionToken(
  token: string,
  secret: string
): Promise<{ userId: number } | null> {
  const parts = token.split('.')
  if (parts.length !== 2) return null

  const [payloadB64, providedSig] = parts
  const expectedSig = await signPayload(payloadB64, secret)

  const validSignature = await constantTimeEqual(providedSig, expectedSig)
  if (!validSignature) return null

  const decoded = fromBase64Url(payloadB64)
  if (!decoded) return null

  try {
    const payload = JSON.parse(new TextDecoder().decode(decoded)) as Partial<SessionPayload>
    if (
      typeof payload.userId !== 'number' ||
      !Number.isInteger(payload.userId) ||
      typeof payload.exp !== 'number'
    ) {
      return null
    }
    if (payload.exp < Math.floor(Date.now() / 1000)) {
      return null
    }
    return { userId: payload.userId }
  } catch {
    return null
  }
}

export const SESSION_COOKIE_NAME = 'session'
export const SESSION_MAX_AGE = SESSION_TTL_SECONDS
