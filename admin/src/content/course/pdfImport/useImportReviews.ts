import { useCallback, useState } from 'react'
import { listRecords, reviewKey, saveRecord } from './importRecord.ts'
import type { ReviewItem } from './buildLesson.ts'

const read = (contentId: string) => {
  const records = listRecords(contentId)
  return { reviews: records.flatMap((r) => r.review), seen: new Set(records.flatMap((r) => r.seen)) }
}

/** Review items of every PDF imported into this course, and which of them the teacher has checked. */
export function useImportReviews(contentId: string) {
  const [state, setState] = useState(() => read(contentId))
  const refresh = useCallback(() => setState(read(contentId)), [contentId])
  // Marks every given item checked, in whichever record holds it
  const markSeen = useCallback(
    (items: ReviewItem[]) => {
      const keys = new Set(items.map(reviewKey))
      for (const record of listRecords(contentId)) {
        const add = record.review.map(reviewKey).filter((k) => keys.has(k) && !record.seen.includes(k))
        if (add.length > 0) saveRecord(contentId, { ...record, seen: [...record.seen, ...add] })
      }
      setState(read(contentId))
    },
    [contentId],
  )
  return { ...state, markSeen, refresh }
}
