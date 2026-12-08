import { useCallback, useEffect, useState } from 'react'
import { loadExampleSet } from '../../../../src/features/dictionary/examples.ts'
import { useRuntimeSources } from '../../../../src/features/dictionary/runtime/runtimeSourcesContext.ts'
import type { ExampleSet } from '../../../../src/features/dictionary/types.ts'
import { findTatoebaExamples, type TatoebaCandidate } from './tatoebaExamples.ts'

const LEVELS = [1, 2, 3, 4] as const
type Level = (typeof LEVELS)[number]
const LIMIT = 20

export interface TatoebaExamplesState {
  /** `error` only when no level loaded; a partial load is `ready` with `missingLevels`. */
  status: 'idle' | 'loading' | 'ready' | 'error'
  candidates: TatoebaCandidate[]
  /** HSK levels whose sets failed to load: their sentences are not among the candidates. */
  missingLevels: Level[]
  /** Loads the failed levels again. */
  retry: () => void
}

const NONE: TatoebaCandidate[] = []
const NO_LEVELS: Level[] = []

/** Per level: the loaded set, `'error'`, or absent while it loads. */
type Loaded = Partial<Record<Level, ExampleSet | 'error'>>

/**
 * Candidate Tatoeba sentences for `words`. HSK 1-4 example sets are loaded
 * once per mount (in parallel, each on its own); later word changes only
 * re-filter them. A level that fails is left out until `retry`.
 */
export function useTatoebaExamples(words: readonly string[]): TatoebaExamplesState {
  const { fetchFn } = useRuntimeSources()
  const key = words.join('\n')
  const active = key.split('\n').some((word) => word !== '')
  const [loaded, setLoaded] = useState<Loaded>({})
  // The levels to (re)load: all at first, then the failed ones on `retry`
  const [toLoad, setToLoad] = useState<readonly Level[]>(LEVELS)

  useEffect(() => {
    if (!active) return
    let cancelled = false
    for (const level of toLoad) {
      loadExampleSet(level, fetchFn).then(
        (set) => !cancelled && setLoaded((current) => ({ ...current, [level]: set })),
        () => !cancelled && setLoaded((current) => ({ ...current, [level]: 'error' })),
      )
    }
    return () => {
      cancelled = true
    }
  }, [active, toLoad, fetchFn])

  const retry = useCallback(() => {
    const failed = LEVELS.filter((level) => loaded[level] === 'error')
    if (failed.length === 0) return
    setLoaded((current) => {
      const next = { ...current }
      for (const level of failed) delete next[level]
      return next
    })
    setToLoad(failed)
  }, [loaded])

  if (!active) return { status: 'idle', candidates: NONE, missingLevels: NO_LEVELS, retry }
  const results = LEVELS.map((level) => loaded[level])
  if (results.some((result) => result === undefined)) {
    return { status: 'loading', candidates: NONE, missingLevels: NO_LEVELS, retry }
  }
  const sets = results.filter((result): result is ExampleSet => result !== 'error')
  const missingLevels = LEVELS.filter((level) => loaded[level] === 'error')
  if (sets.length === 0) return { status: 'error', candidates: NONE, missingLevels, retry }
  return { status: 'ready', candidates: findTatoebaExamples(sets, key.split('\n'), LIMIT), missingLevels, retry }
}
