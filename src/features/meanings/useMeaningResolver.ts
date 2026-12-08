import { useMemo } from 'react'
import { useSettings } from '../settings/settingsContext.ts'
import { useStudySets } from '../studySets/useStudySets.ts'
import { buildMeaningIndex, createMeaningResolver, type MeaningResolver } from './resolveMeaning.ts'

/**
 * A function that builds a resolver from the language and sets of the moment
 * it is called. A session calls it once when it is created (and again for a
 * restart), so changing the language later never alters a session in
 * progress; the next session uses the new one. Call the returned function
 * only when a session is created (initializer or event handler), never during
 * render for display.
 */
export function useMeaningResolverFactory(setId: string | null): () => MeaningResolver {
  const studySets = useStudySets()
  const { meaningLanguage } = useSettings().settings
  return () => createMeaningResolver({ language: meaningLanguage, setId }, buildMeaningIndex(studySets))
}

/** A resolver that follows the settings: for pages that are not a session (the set word list). */
export function useCurrentMeaningResolver(setId: string | null): MeaningResolver {
  const studySets = useStudySets()
  const { meaningLanguage } = useSettings().settings
  return useMemo(
    () => createMeaningResolver({ language: meaningLanguage, setId }, buildMeaningIndex(studySets)),
    [studySets, meaningLanguage, setId],
  )
}
