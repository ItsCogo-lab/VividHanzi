import { useMemo } from 'react'
import { grammarPoints } from '../../data/grammar.ts'
import { usePublishedContent } from '../content/contentContext.ts'
import { fromBundledPoint } from './grammar.ts'
import { mergeGrammarNotes } from './mergeGrammarNotes.ts'
import type { GrammarNote } from './types.ts'

const bundledNotes: readonly GrammarNote[] = grammarPoints.map(fromBundledPoint)

/** The bundled grammar notes with the published ones merged in. */
export function useGrammarNotes(): readonly GrammarNote[] {
  const { items } = usePublishedContent()
  return useMemo(() => mergeGrammarNotes(bundledNotes, items), [items])
}
