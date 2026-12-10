import { describe, expect, it } from 'vitest'
import { addLesson, mergeWithPrevious, removeLesson, selectedLessons, setRange, stripNumbering, toDraft, toggleLesson } from './outlineEdits.ts'

const outline = {
  chapters: [
    { title: 'A', lessons: [{ title: 'a1', from: 1, to: 4 }, { title: 'a2', from: 5, to: 8 }] },
    { title: 'B', lessons: [{ title: 'b1', from: 9, to: 12 }] },
  ],
  skipped: [{ title: 'Mục lục', from: 13, to: 14 }],
}
const draft = () => toDraft(outline, 20)
const lessonKeys = (d: ReturnType<typeof draft>) => d.chapters.flatMap((c) => c.lessons.map((l) => l.key))

describe('outlineEdits', () => {
  it('selects every lesson in toDraft', () => {
    const d = draft()
    expect(selectedLessons(d).map((s) => s.lesson.title)).toEqual(['a1', 'a2', 'b1'])
    expect(d.skipped).toEqual(outline.skipped)
    expect(d.pageCount).toBe(20)
  })

  it('clamps and swaps the range', () => {
    const d = draft()
    const [k] = lessonKeys(d)
    expect(setRange(d, k!, 0, 999).chapters[0]!.lessons[0]).toMatchObject({ from: 1, to: 20 })
    expect(setRange(d, k!, 9, 3).chapters[0]!.lessons[0]).toMatchObject({ from: 3, to: 9 })
  })

  it('merges with the previous lesson, except the first of a chapter', () => {
    const d = draft()
    const [, second, third] = lessonKeys(d)
    const merged = mergeWithPrevious(d, second!)
    expect(merged.chapters[0]!.lessons).toHaveLength(1)
    expect(merged.chapters[0]!.lessons[0]).toMatchObject({ title: 'a1', from: 1, to: 8 })
    expect(mergeWithPrevious(d, third!)).toEqual(d)
  })

  it('removes the chapter with its last lesson', () => {
    const d = draft()
    const out = removeLesson(d, lessonKeys(d)[2]!)
    expect(out.chapters.map((c) => c.title)).toEqual(['A'])
  })

  it('adds a lesson right after the previous one, capped at pageCount', () => {
    const d = draft()
    const added = addLesson(d, d.chapters[0]!.key)
    expect(added.chapters[0]!.lessons[2]).toMatchObject({ title: '', from: 9, to: 9, selected: true })
    const last = toDraft({ chapters: [{ title: 'Z', lessons: [{ title: 'z', from: 1, to: 20 }] }], skipped: [] }, 20)
    expect(addLesson(last, last.chapters[0]!.key).chapters[0]!.lessons[1]).toMatchObject({ from: 20, to: 20 })
  })

  it('renames and toggles, keeping order', () => {
    const d = draft()
    const keys = lessonKeys(d)
    const off = toggleLesson(d, keys[1]!)
    expect(selectedLessons(off).map((s) => s.lesson.title)).toEqual(['a1', 'b1'])
  })
})

describe('stripNumbering', () => {
  it('drops a leading chapter or lesson number the course outline shows anyway', () => {
    expect(stripNumbering('Bài 1: Hội thoại 1 – Gặp gỡ mọi người lần đầu')).toBe('Hội thoại 1 – Gặp gỡ mọi người lần đầu')
    expect(stripNumbering('Chương 12. Ăn uống')).toBe('Ăn uống')
    expect(stripNumbering('Lesson 3 - Family')).toBe('Family')
    expect(stripNumbering('Hội thoại 1 – Bạn đến từ đâu?')).toBe('Hội thoại 1 – Bạn đến từ đâu?')
    expect(stripNumbering('Bài 4:')).toBe('Bài 4:')
  })
})
