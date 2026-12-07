import { useEffect, useState } from 'react'
import { loadExampleSet } from '../../../../src/features/dictionary/examples.ts'
import { useRuntimeSources } from '../../../../src/features/dictionary/runtime/runtimeSourcesContext.ts'
import type { ExampleSet } from '../../../../src/features/dictionary/types.ts'
import { findTatoebaExamples, type TatoebaCandidate } from './tatoebaExamples.ts'

const LEVELS = [1, 2, 3, 4] as const
const LIMIT = 20

export interface TatoebaExamplesState {
  status: 'idle' | 'loading' | 'ready' | 'error'
  candidates: TatoebaCandidate[]
}

const NONE: TatoebaCandidate[] = []

/**
 * Candidate Tatoeba sentences for `words`. HSK 1-4 example sets are loaded
 * once per mount (in parallel); later word changes only re-filter them.
 */
export function useTatoebaExamples(words: readonly string[]): TatoebaExamplesState {
  const { fetchFn } = useRuntimeSources()
  const key = words.join('\n')
  const active = key.split('\n').some((word) => word !== '')
  const [loaded, setLoaded] = useState<{ sets: ExampleSet[] } | 'error'>()

  useEffect(() => {
    if (!active || loaded) return
    let cancelled = false
    Promise.all(LEVELS.map((level) => loadExampleSet(level, fetchFn))).then(
      (sets) => !cancelled && setLoaded({ sets }),
      () => !cancelled && setLoaded('error'),
    )
    return () => {
      cancelled = true
    }
  }, [active, loaded, fetchFn])

  if (!active) return { status: 'idle', candidates: NONE }
  if (loaded === 'error') return { status: 'error', candidates: NONE }
  if (!loaded) return { status: 'loading', candidates: NONE }
  return { status: 'ready', candidates: findTatoebaExamples(loaded.sets, key.split('\n'), LIMIT) }
}
