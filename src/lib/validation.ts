import type { Context } from 'hono'

/**
 * Converte um parâmetro de rota em inteiro positivo válido.
 */
export function parsePositiveId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null
  const id = Number(raw)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

/**
 * Lê o corpo JSON de forma segura, retornando null se o JSON for inválido.
 */
export async function readJsonObject(c: Context): Promise<Record<string, unknown> | null> {
  try {
    const body = await c.req.json()
    if (body && typeof body === 'object' && !Array.isArray(body)) {
      return body as Record<string, unknown>
    }
    return null
  } catch {
    return null
  }
}

export function readRequiredString(
  value: unknown,
  minLength = 1,
  maxLength = 200
): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (trimmed.length < minLength || trimmed.length > maxLength) return null
  return trimmed
}

export function readOptionalString(value: unknown, maxLength = 500): string | null {
  if (value === undefined || value === null || value === '') return ''
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length <= maxLength ? trimmed : null
}

export function readPositiveInt(value: unknown, max = 10000): number | null {
  const num = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  if (typeof num !== 'number' || !Number.isInteger(num) || num <= 0 || num > max) {
    return null
  }
  return num
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export function isUniqueConstraintError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return message.includes('UNIQUE constraint failed')
}
