import { createContext, use } from 'react'
import { dictionaryMeanings, type MeaningResolver } from './resolveMeaning.ts'

/**
 * The meaning resolver of the session being shown. Outside a session it is
 * the dictionary, so components behave as they always did.
 */
export const MeaningResolverContext = createContext<MeaningResolver>(dictionaryMeanings)

export function useMeaning(): MeaningResolver {
  return use(MeaningResolverContext)
}
