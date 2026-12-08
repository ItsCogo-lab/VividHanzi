export type ContentLanguage = 'vi' | 'en'

/** Text in the languages we write content in. Vietnamese is required to publish; English is optional. */
export interface LocalizedText {
  vi: string
  en?: string
}

export type ContentKind = 'reading' | 'topic_set' | 'grammar' | 'course'

export type ContentStatus = 'draft' | 'in_review' | 'changes_requested' | 'published' | 'archived'

/** A published version of a piece of content, as the learner app receives it. */
export interface PublishedContent {
  contentId: string
  kind: ContentKind
  slug: string
  version: number
  data: unknown
  /** Unpublished: not listed any more, but still openable. */
  retired: boolean
}
