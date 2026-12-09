import type { ContentKind } from '../../../src/features/content/types.ts'

/** The sidebar page that lists each kind (spec 2026-12-09-admin-ui-design §7b). */
export const LIST_PATHS: Record<ContentKind, string> = {
  course: '/courses',
  topic_set: '/topic-sets',
  grammar: '/grammar',
  reading: '/readings',
}
