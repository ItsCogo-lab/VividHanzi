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

/** The engine once it has loaded; `annotate` is `null` until then, and `failed` says it could not be loaded. */
export function useAnnotate(): { annotate: Annotate | null; failed: boolean } {
  const [annotate, setAnnotate] = useState<Annotate | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let cancelled = false
    loadAnnotate().then(
      (loaded) => !cancelled && setAnnotate(() => loaded),
      () => !cancelled && setFailed(true),
    )
    return () => {
      cancelled = true
    }
  }, [])
  return { annotate, failed }
}
