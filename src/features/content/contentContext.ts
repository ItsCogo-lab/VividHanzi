import { createContext, use } from 'react'
import type { PublishedContent } from './types.ts'

export interface PublishedContentState {
  items: readonly PublishedContent[]
  status: 'idle' | 'syncing' | 'ready'
  /** The cached content has been read (or reading failed); always true without Supabase. */
  cacheRead: boolean
}

export const ContentContext = createContext<PublishedContentState | null>(null)

export function usePublishedContent(): PublishedContentState {
  const state = use(ContentContext)
  if (!state) throw new Error('usePublishedContent must be used within <ContentProvider>')
  return state
}
