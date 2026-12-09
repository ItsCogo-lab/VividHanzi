import type { ContentStatus } from '../../../src/features/content/types.ts'
import { text } from '../text.ts'

const TONES: Record<ContentStatus, string> = {
  draft: 'bg-status-draft text-status-draft-ink',
  in_review: 'bg-status-review text-status-review-ink',
  changes_requested: 'bg-status-changes text-status-changes-ink',
  published: 'bg-status-published text-status-published-ink',
  archived: 'bg-status-archived text-status-archived-ink line-through',
}

export function StatusBadge({ status }: { status: ContentStatus }) {
  return (
    <span data-status={status} className={`inline-block rounded-full px-2 py-0.5 text-sm font-medium ${TONES[status]}`}>
      {text.statusNames[status]}
    </span>
  )
}
