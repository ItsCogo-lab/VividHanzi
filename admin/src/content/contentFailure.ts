import { AdminApiError } from '../lib/apiError.ts'
import { text } from '../text.ts'

/** A failed content action, as shown above the page. */
export type Failure = { kind: 'conflict' } | { kind: 'message'; message: string }

export function toFailure(error: unknown): Failure {
  if (error instanceof AdminApiError) {
    if (error.kind === 'conflict') return { kind: 'conflict' }
    if (error.kind === 'invalid' && error.message !== '') {
      return { kind: 'message', message: text.contentError[error.message] ?? error.message }
    }
  }
  return { kind: 'message', message: text.error }
}
