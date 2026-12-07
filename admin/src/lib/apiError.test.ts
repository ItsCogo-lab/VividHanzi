import { describe, expect, it } from 'vitest'
import { AdminApiError, toAdminApiError } from './apiError.ts'

describe('toAdminApiError', () => {
  it.each([
    ['42501', 'forbidden'],
    ['PT409', 'conflict'],
    ['PT422', 'invalid'],
    ['23505', 'duplicate'],
  ])('maps %s to %s and keeps the message', (code, kind) => {
    const error = toAdminApiError({ code, message: 'cannot_change_own_role' })
    expect(error).toBeInstanceOf(AdminApiError)
    expect(error.kind).toBe(kind)
    expect(error.code).toBe(code)
    expect(error.message).toBe('cannot_change_own_role')
  })

  it('maps a fetch failure to network', () => {
    expect(toAdminApiError(new TypeError('Failed to fetch')).kind).toBe('network')
  })

  it('maps a postgrest-js fetch failure (returned, not thrown) to network', () => {
    expect(toAdminApiError({ code: '', message: 'TypeError: Failed to fetch' }).kind).toBe('network')
    expect(toAdminApiError({ message: 'NetworkError when attempting to fetch' }).kind).toBe('network')
  })

  it('maps anything else to unknown', () => {
    expect(toAdminApiError({ weird: true }).kind).toBe('unknown')
    expect(toAdminApiError('boom').kind).toBe('unknown')
  })

  it('returns an AdminApiError unchanged', () => {
    const error = new AdminApiError('invalid', 'PT422', 'x')
    expect(toAdminApiError(error)).toBe(error)
  })
})
