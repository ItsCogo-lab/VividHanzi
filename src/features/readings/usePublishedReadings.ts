import { useMemo } from 'react'
import { useSettings } from '../settings/settingsContext.ts'
import { usePublishedContent, type PublishedContentState } from '../content/contentContext.ts'
import { parseReadingContent, toReading } from '../content/reading.ts'
import type { ContentLanguage, PublishedContent } from '../content/types.ts'
import { sentenceText } from './reading.ts'
import type { Reading } from './types.ts'

export interface PublishedReading {
  slug: string
  reading: Reading
  /** Unpublished: not listed any more, but still openable. */
  retired: boolean
}

/** The readings among the published content; broken data is skipped. */
export function listPublishedReadings(items: readonly PublishedContent[], language: ContentLanguage): PublishedReading[] {
  return items.flatMap((item) => {
    if (item.kind !== 'reading') return []
    const content = parseReadingContent(item.data)
    return content ? [{ slug: item.slug, reading: toReading(content, language), retired: item.retired }] : []
  })
}

const collator = new Intl.Collator('zh')

/** By HSK level, the ones without a level last, and by title within a level. */
export function sortReadings(readings: readonly PublishedReading[]): PublishedReading[] {
  return [...readings].sort(
    (a, b) =>
      (a.reading.level ?? Infinity) - (b.reading.level ?? Infinity) ||
      collator.compare(sentenceText(a.reading.title), sentenceText(b.reading.title)),
  )
}

export function usePublishedReadings(): { readings: PublishedReading[]; status: PublishedContentState['status'] } {
  const { items, status } = usePublishedContent()
  const { settings } = useSettings()
  const language = settings.meaningLanguage
  const readings = useMemo(() => listPublishedReadings(items, language), [items, language])
  return { readings, status }
}
