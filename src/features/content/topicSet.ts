import type { StudyItemId } from '../dictionary/studyItem.ts'
import { isRecord } from '../../lib/guards.ts'
import type { SetMeaning, StudySet } from '../studySets/types.ts'
import { parseLocalizedText, pickLocalized } from './localized.ts'
import type { ContentLanguage, LocalizedText } from './types.ts'

export interface TopicSetContent {
  name: LocalizedText
  description: LocalizedText
  icon: string
  itemIds: StudyItemId[]
  meanings: Partial<Record<StudyItemId, LocalizedText>>
}

export function emptyTopicSet(): TopicSetContent {
  return { name: { vi: '' }, description: { vi: '' }, icon: '', itemIds: [], meanings: {} }
}

function isStudyItemId(value: unknown): value is StudyItemId {
  return typeof value === 'string' && (value.startsWith('word:') || value.startsWith('char:'))
}

/** Structure only: never rejects content for a missing `vi`. Malformed items are dropped. */
export function parseTopicSetContent(data: unknown): TopicSetContent | null {
  if (!isRecord(data)) return null
  const name = parseLocalizedText(data.name)
  const description = parseLocalizedText(data.description)
  if (!name || !description) return null
  const itemIds = Array.isArray(data.itemIds) ? data.itemIds.filter(isStudyItemId) : []
  const meanings: Partial<Record<StudyItemId, LocalizedText>> = {}
  if (isRecord(data.meanings)) {
    for (const [id, value] of Object.entries(data.meanings)) {
      const meaning = parseLocalizedText(value)
      if (isStudyItemId(id) && meaning) meanings[id] = meaning
    }
  }
  return { name, description, icon: typeof data.icon === 'string' ? data.icon : '', itemIds, meanings }
}

export function toTopicStudySet(slug: string, content: TopicSetContent, options: { retired: boolean; language: ContentLanguage }): StudySet {
  const meanings: Partial<Record<StudyItemId, SetMeaning>> = {}
  for (const [id, text] of Object.entries(content.meanings)) {
    if (text) meanings[id as StudyItemId] = { kind: 'localized', text }
  }
  return {
    id: `topic-${slug}`,
    type: 'topic',
    name: pickLocalized(content.name, options.language),
    description: pickLocalized(content.description, options.language),
    icon: content.icon === '' ? '·' : content.icon,
    itemIds: content.itemIds,
    meanings,
    ...(options.retired ? { retired: true } : {}),
  }
}

export function validateTopicSet(
  content: TopicSetContent,
  hasItem: (id: StudyItemId) => boolean,
): { errors: string[]; warnings: string[] } {
  const errors: string[] = []
  const warnings: string[] = []
  if (content.name.vi.trim() === '') errors.push('Thiếu tên tiếng Việt')
  if (content.description.vi.trim() === '') errors.push('Thiếu mô tả tiếng Việt')
  if (content.icon.trim() === '') errors.push('Thiếu biểu tượng')
  if (content.itemIds.length === 0) errors.push('Bộ chưa có từ nào')
  const seen = new Set<StudyItemId>()
  const reported = new Set<StudyItemId>()
  for (const id of content.itemIds) {
    if (seen.has(id) && !reported.has(id)) {
      errors.push(`Từ lặp lại: ${id}`)
      reported.add(id)
    }
    seen.add(id)
  }
  for (const id of seen) {
    if (!hasItem(id)) errors.push(`Không có trong từ điển: ${id}`)
  }
  const missing = [...seen].filter((id) => (content.meanings[id]?.vi ?? '').trim() === '').length
  if (missing > 0) warnings.push(`${missing} từ chưa có nghĩa tiếng Việt`)
  return { errors, warnings }
}
