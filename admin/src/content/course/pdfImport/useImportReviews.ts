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
  const toggleSeen = useCallback(
    (item: ReviewItem) => {
      const key = reviewKey(item)
      const record = listRecords(contentId).find((r) => r.review.some((r2) => reviewKey(r2) === key))
      if (record) {
        const seen = record.seen.includes(key) ? record.seen.filter((k) => k !== key) : [...record.seen, key]
        saveRecord(contentId, { ...record, seen })
      }
      setState(read(contentId))
    },
    [contentId],
  )
  return { ...state, toggleSeen, refresh }
}
