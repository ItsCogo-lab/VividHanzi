import { useEffect, useState } from 'react'
import type { Annotate } from './readingDraft.ts'

/** The pinyin engine is large: loaded only when the reading editor needs it. */
export async function loadAnnotate(): Promise<Annotate> {
  const [{ annotateSentence }, { getDatasetReadings }] = await Promise.all([
    import('../../../../src/features/customSets/pinyinEngine.ts'),
    import('../../../../src/features/customSets/sentenceProcessing.ts'),
  ])
  return (chinese) => annotateSentence(chinese, getDatasetReadings)
}

/** The engine once it has loaded; `null` until then (or if it fails to load). */
export function useAnnotate(): Annotate | null {
  const [annotate, setAnnotate] = useState<Annotate | null>(null)
  useEffect(() => {
    let cancelled = false
    loadAnnotate().then(
      (loaded) => !cancelled && setAnnotate(() => loaded),
      () => {},
    )
    return () => {
      cancelled = true
    }
  }, [])
  return annotate
}
