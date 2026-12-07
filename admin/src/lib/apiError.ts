export type AdminApiErrorKind = 'forbidden' | 'conflict' | 'invalid' | 'duplicate' | 'network' | 'unknown'

/** A failed call to the backend. `message` is the machine-readable code (e.g. `cannot_change_own_role`). */
export class AdminApiError extends Error {
  kind: AdminApiErrorKind
  code: string

  constructor(kind: AdminApiErrorKind, code: string, message: string) {
    super(message)
    this.name = 'AdminApiError'
    this.kind = kind
    this.code = code
  }
}

const KINDS: Record<string, AdminApiErrorKind> = { '42501': 'forbidden', PT409: 'conflict', PT422: 'invalid', '23505': 'duplicate' }

/** Turns whatever a Supabase call produced into an AdminApiError. */
export function toAdminApiError(error: unknown): AdminApiError {
  if (error instanceof AdminApiError) return error
  if (error instanceof TypeError) return new AdminApiError('network', '', error.message)
  if (typeof error === 'object' && error !== null) {
    const { code, message } = error as { code?: unknown; message?: unknown }
    const codeText = typeof code === 'string' ? code : ''
    const messageText = typeof message === 'string' ? message : ''
    // postgrest-js reports fetch failures as `{ code: '', message: 'TypeError: Failed to fetch' }`
    if (codeText === '' && (/^(TypeError|FetchError)\b/.test(messageText) || /failed to fetch|network/i.test(messageText))) {
      return new AdminApiError('network', codeText, messageText)
    }
    return new AdminApiError(KINDS[codeText] ?? 'unknown', codeText, messageText)
  }
  return new AdminApiError('unknown', '', String(error))
}

const HTTP_KINDS: Record<number, AdminApiErrorKind> = { 400: 'invalid', 403: 'forbidden', 422: 'invalid' }

/** Turns the `error` of `functions.invoke` into an AdminApiError, reading the JSON `error` string of an HTTP failure. */
export async function functionErrorToAdminApiError(error: unknown): Promise<AdminApiError> {
  const context = typeof error === 'object' && error !== null ? (error as { context?: unknown }).context : undefined
  if (context instanceof Response) {
    let message = ''
    try {
      const body: unknown = await context.json()
      const text = typeof body === 'object' && body !== null ? (body as { error?: unknown }).error : undefined
      if (typeof text === 'string') message = text
    } catch {
      // body is not JSON
    }
    return new AdminApiError(HTTP_KINDS[context.status] ?? 'unknown', String(context.status), message || `HTTP ${context.status}`)
  }
  if (error instanceof Error && error.name === 'FunctionsFetchError') return new AdminApiError('network', '', error.message)
  return toAdminApiError(error)
}
