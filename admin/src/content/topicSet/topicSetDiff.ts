import type { TopicSetContent } from '../../../../src/features/content/topicSet.ts'
import type { LocalizedText } from '../../../../src/features/content/types.ts'

const sameText = (a: LocalizedText | undefined, b: LocalizedText | undefined, language: 'vi' | 'en') =>
  (a?.[language] ?? '') === (b?.[language] ?? '')

const sameMeaning = (a: LocalizedText | undefined, b: LocalizedText | undefined) =>
  sameText(a, b, 'vi') && sameText(a, b, 'en')

/**
 * What a draft changes in the published set, as short Vietnamese labels for
 * the review page. A missing English text counts as empty.
 */
export function diffTopicSet(published: TopicSetContent | null, draft: TopicSetContent): string[] {
  if (published === null) return ['Bộ mới']
  const changes: string[] = []
  if (!sameText(published.name, draft.name, 'vi')) changes.push('Tên (vi)')
  if (!sameText(published.name, draft.name, 'en')) changes.push('Tên (en)')
  if (!sameText(published.description, draft.description, 'vi')) changes.push('Mô tả (vi)')
  if (!sameText(published.description, draft.description, 'en')) changes.push('Mô tả (en)')
  if (published.icon !== draft.icon) changes.push('Biểu tượng')

  const before = new Set(published.itemIds)
  const after = new Set(draft.itemIds)
  const added = [...after].filter((id) => !before.has(id)).length
  const removed = [...before].filter((id) => !after.has(id)).length
  if (added > 0) changes.push(`Thêm ${added} từ`)
  if (removed > 0) changes.push(`Bỏ ${removed} từ`)

  // Order of the words in both versions, ignoring the ones added or removed
  const keptBefore = published.itemIds.filter((id) => after.has(id))
  const keptAfter = draft.itemIds.filter((id) => before.has(id))
  if (keptBefore.join('\n') !== keptAfter.join('\n')) changes.push('Đổi thứ tự từ')

  const meanings = [...after].filter(
    (id) => before.has(id) && !sameMeaning(published.meanings[id], draft.meanings[id]),
  ).length
  if (meanings > 0) changes.push(`Nghĩa của ${meanings} từ`)
  return changes
}
