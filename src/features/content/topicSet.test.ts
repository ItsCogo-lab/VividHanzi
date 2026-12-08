import { describe, expect, it } from 'vitest'
import type { StudyItemId } from '../dictionary/studyItem.ts'
import { emptyTopicSet, parseTopicSetContent, toTopicStudySet, validateTopicSet, type TopicSetContent } from './topicSet.ts'

const full: TopicSetContent = {
  name: { vi: 'Ăn uống', en: 'Food' },
  description: { vi: 'Đồ ăn', en: 'Things to eat' },
  icon: '食',
  itemIds: ['word:你好', 'char:好'],
  meanings: { 'word:你好': { vi: 'xin chào' }, 'char:好': { vi: 'tốt' } },
}
const all = () => true

describe('parseTopicSetContent', () => {
  it('keeps valid data', () => {
    expect(parseTopicSetContent(full)).toEqual(full)
  })
  it('drops malformed ids', () => {
    expect(parseTopicSetContent({ ...full, itemIds: ['word:你好', 'bad', 3] })?.itemIds).toEqual(['word:你好'])
  })
  it('defaults missing meanings and drops bad ones', () => {
    const { meanings: _m, ...rest } = full
    expect(parseTopicSetContent(rest)?.meanings).toEqual({})
    expect(parseTopicSetContent({ ...full, meanings: { 'word:a': { vi: 1 }, bad: { vi: 'x' }, 'char:b': { vi: 'y' } } })?.meanings).toEqual({ 'char:b': { vi: 'y' } })
  })
  it('rejects a non-object name', () => {
    expect(parseTopicSetContent({ ...full, name: 'x' })).toBeNull()
  })
  it('parses content with empty vi', () => {
    expect(parseTopicSetContent(emptyTopicSet())).toEqual(emptyTopicSet())
  })
})

describe('toTopicStudySet', () => {
  it('builds the study set', () => {
    const set = toTopicStudySet('food', full, { retired: false, language: 'vi' })
    expect(set).toEqual({
      id: 'topic-food',
      type: 'topic',
      name: 'Ăn uống',
      description: 'Đồ ăn',
      icon: '食',
      itemIds: full.itemIds,
      meanings: {
        'word:你好': { kind: 'localized', text: { vi: 'xin chào' } },
        'char:好': { kind: 'localized', text: { vi: 'tốt' } },
      },
    })
  })
  it('uses the chosen language, falling back to vi when it is missing', () => {
    const en = toTopicStudySet('food', full, { retired: false, language: 'en' })
    expect(en.name).toBe('Food')
    expect(en.description).toBe('Things to eat')
    const missing = toTopicStudySet('food', { ...full, name: { vi: 'Ăn uống' } }, { retired: false, language: 'en' })
    expect(missing.name).toBe('Ăn uống')
  })
  it('falls back to en, default icon, and flags retired', () => {
    const set = toTopicStudySet('food', { ...full, name: { vi: '', en: 'Food' }, icon: '' }, { retired: true, language: 'vi' })
    expect(set.name).toBe('Food')
    expect(set.icon).toBe('·')
    expect(set.retired).toBe(true)
  })
})

describe('validateTopicSet', () => {
  it('passes a full set', () => {
    expect(validateTopicSet(full, all)).toEqual({ errors: [], warnings: [] })
  })
  it('reports an empty set', () => {
    expect(validateTopicSet(emptyTopicSet(), all).errors).toEqual([
      'Thiếu tên tiếng Việt',
      'Thiếu mô tả tiếng Việt',
      'Thiếu biểu tượng',
      'Bộ chưa có từ nào',
    ])
  })
  it('treats whitespace as missing', () => {
    const errors = validateTopicSet({ ...full, name: { vi: ' ' }, description: { vi: '\n' } }, all).errors
    expect(errors).toEqual(['Thiếu tên tiếng Việt', 'Thiếu mô tả tiếng Việt'])
  })
  it('reports duplicates and unknown items', () => {
    const itemIds: StudyItemId[] = ['word:你好', 'word:你好', 'char:好']
    const result = validateTopicSet({ ...full, itemIds }, (id) => id !== 'char:好')
    expect(result.errors).toEqual(['Từ lặp lại: word:你好', 'Không có trong từ điển: char:好'])
  })
  it('warns about missing meanings', () => {
    const result = validateTopicSet({ ...full, meanings: { 'word:你好': { vi: ' ' } } }, all)
    expect(result.warnings).toEqual(['2 từ chưa có nghĩa tiếng Việt'])
  })
})
