import { parseTopicSetContent, toTopicStudySet } from '../content/topicSet.ts'
import type { PublishedContent } from '../content/types.ts'
import type { StudySet } from './types.ts'

/** Published topic sets as study sets; kinds other than topic_set and malformed data are skipped. */
export function publishedTopicSets(items: readonly PublishedContent[]): StudySet[] {
  const sets: StudySet[] = []
  for (const item of items) {
    if (item.kind !== 'topic_set') continue
    const content = parseTopicSetContent(item.data)
    if (content) sets.push(toTopicStudySet(item.slug, content, { retired: item.retired }))
  }
  return sets
}

/** Published sets replace bundled ones with the same id, in place; new ones go after the last topic. */
export function mergeTopicSets(appSets: readonly StudySet[], published: readonly StudySet[]): StudySet[] {
  if (published.length === 0) return [...appSets]
  const byId = new Map(published.map((set) => [set.id, set]))
  const existing = new Set(appSets.map((set) => set.id))
  const merged = appSets.map((set) => byId.get(set.id) ?? set)
  const added = published.filter((set) => !existing.has(set.id))
  const lastTopic = merged.findLastIndex((set) => set.type === 'topic')
  merged.splice(lastTopic + 1, 0, ...added)
  return merged
}
