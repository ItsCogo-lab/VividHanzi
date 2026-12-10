import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { emptyReading } from '../../content/reading.ts'
import { createFakeFetch, jsonResponse } from '../../../test/fakeFetch.ts'
import { memoryStorage } from '../../../test/memoryStorage.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { saveProgress, } from '../../progress/storage.ts'
import { createEmptyProgress, recordAnswer } from '../../progress/progress.ts'
import { saveCourseProgress } from '../progress.ts'
import { ContinueCard } from './ContinueCard.tsx'

const config = { url: 'https://x.supabase.co', publishableKey: 'k' }
const lesson = (id: string, title: string) => ({
  id,
  title: { vi: title },
  words: [],
  grammar: [],
  sentences: [],
  dialogue: emptyReading(),
  questions: [],
})
const course = {
  title: { vi: 'Khoá 1' },
  description: { vi: 'Mô tả' },
  level: 1,
  chapters: [{ id: 'c', title: { vi: 'Chương' }, lessons: [lesson('l1', 'Chào hỏi'), lesson('l2~1', 'Số đếm · Phần 1/2'), lesson('l2~2', 'Số đếm · Phần 2/2')] }],
}
const fetchFn = createFakeFetch([
  [/select=content_id,kind/, jsonResponse([{ content_id: 'b', kind: 'course', slug: 'hsk1', version: 1 }])],
  [/select=content_id,data/, jsonResponse([{ content_id: 'b', data: course }])],
]).fetch
const done = (...ids: string[]) => ({
  lessons: Object.fromEntries(ids.map((id) => [id, { status: 'done' as const, score: 1, at: '2026-01-01T00:00:00.000Z' }])),
})

describe('ContinueCard', () => {
  it('renders nothing before any course has progress', () => {
    renderWithProviders(<ContinueCard />, { contentConfig: config, fetchFn })
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('shows course, lesson without part suffix, part k/n, progress and a link', async () => {
    const storage = memoryStorage()
    saveCourseProgress({ hsk1: done('l1', 'l2~1') }, storage)
    renderWithProviders(<ContinueCard />, { storage, contentConfig: config, fetchFn })
    expect(await screen.findByText('Số đếm')).toBeInTheDocument()
    expect(screen.getByText(/Continue · Khoá 1/)).toBeInTheDocument()
    expect(screen.getByText('Part 2/2')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
    expect(screen.getByRole('link', { name: 'Continue' })).toHaveAttribute('href', '/courses/hsk1/lessons/l2~2')
  })

  it('shows the streak chip when there is one', async () => {
    const storage = memoryStorage()
    saveCourseProgress({ hsk1: done('l1') }, storage)
    saveProgress(recordAnswer(createEmptyProgress(), 'word:朋友', true, new Date()), storage)
    renderWithProviders(<ContinueCard />, { storage, contentConfig: config, fetchFn })
    expect(await screen.findByText('1 day')).toBeInTheDocument()
  })
})
