import { describe, expect, it } from 'vitest'
import { AdminApiError } from '../lib/apiError.ts'
import { text } from '../text.ts'
import { toFailure } from './contentFailure.ts'

describe('toFailure', () => {
  it('maps conflicts', () => {
    expect(toFailure(new AdminApiError('conflict', 'PT409', 'stale'))).toEqual({ kind: 'conflict' })
  })

  it.each(['invalid_status', 'missing_vi', 'source_not_confirmed'])('translates %s', (code) => {
    expect(toFailure(new AdminApiError('invalid', 'PT422', code))).toEqual({
      kind: 'message',
      message: text.contentError[code],
    })
  })

  it('falls back to the code for other invalid errors', () => {
    expect(toFailure(new AdminApiError('invalid', 'PT422', 'something_else'))).toEqual({
      kind: 'message',
      message: 'something_else',
    })
  })

  it('falls back to the generic error', () => {
    expect(toFailure(new AdminApiError('network', '', 'x'))).toEqual({ kind: 'message', message: text.error })
    expect(toFailure(new Error('x'))).toEqual({ kind: 'message', message: text.error })
  })
})
