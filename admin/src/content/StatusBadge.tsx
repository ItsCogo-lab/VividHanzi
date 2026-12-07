import type { ContentStatus } from '../../../src/features/content/types.ts'
import { text } from '../text.ts'

const TONES: Record<ContentStatus, string> = {
  draft: 'bg-paper text-ink-muted',
  in_review: 'bg-accent-soft text-accent-strong',
  changes_requested: 'bg-paper text-danger',
  published: 'bg-accent-soft text-accent-strong',
  archived: 'bg-paper text-ink-muted',
}

export function StatusBadge({ status }: { status: ContentStatus }) {
  return (
    <span className={`inline-block rounded-full border border-line px-2 py-0.5 text-sm ${TONES[status]}`}>
      {text.statusNames[status]}
    </span>
  )
}
