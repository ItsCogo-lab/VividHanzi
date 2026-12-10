import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { emptyReading } from '../features/content/reading.ts'
import { saveCourseProgress } from '../features/courses/progress.ts'
import { createFakeFetch, jsonResponse } from '../test/fakeFetch.ts'
import { hskWordItems } from '../features/dictionary/hskDictionary.ts'
import { createEmptyProgress, recordAnswer } from '../features/progress/progress.ts'
import { saveProgress } from '../features/progress/storage.ts'
import type { ProgressData } from '../features/progress/types.ts'
import { memoryStorage } from '../test/memoryStorage.ts'
import { renderWithProviders } from '../test/renderWithProviders.tsx'
import { DashboardPage } from './DashboardPage.tsx'

function renderDashboard(progress: ProgressData = createEmptyProgress()) {
  const storage = memoryStorage()
  saveProgress(progress, storage)
  renderWithProviders(<DashboardPage />, { storage })
}

/** Value of a summary figure, found by its label. */
function getStat(label: string) {
  return screen.getByText(label, { selector: 'dt' }).nextElementSibling?.textContent
}

describe('DashboardPage', () => {
  it('welcomes a new user with everything at zero', () => {
    renderDashboard()

    expect(screen.getByText(/Start a course, or pick an HSK level/)).toBeInTheDocument()
    expect(getStat('Due for review')).toBe('0')
    expect(getStat('Day streak')).toBe('0')
    expect(screen.queryByText(/^\d+ days?$/)).not.toBeInTheDocument()
    expect(getStat('Studied')).toBe(`0 of ${hskWordItems.length}`)
    expect(screen.getByRole('link', { name: 'Start session' })).toHaveAttribute('href', '/study/practice')
  })

  it('shows due reviews, what was studied and the streak', () => {
    const now = new Date()
    let progress = recordAnswer(createEmptyProgress(), 'word:朋友', false, now) // due today
    progress = recordAnswer(progress, 'word:谢谢', true, now) // due tomorrow

    renderDashboard(progress)

    expect(screen.getByText(/ready for review/)).toBeInTheDocument()
    expect(getStat('Due for review')).toBe('1')
    expect(getStat('Studied')).toMatch(/^2 of/)
    expect(getStat('Day streak')).toBe('1')
    expect(screen.getByText('1 day')).toBeInTheDocument() // the chip beside the title, course or not
    // Characters are learned through words: 朋友 and 谢谢 give 朋, 友 and 谢
    expect(screen.getByRole('progressbar', { name: /^Characters: 3 of \d+ studied/ })).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: /^Words: 2 of 1196 studied/ })).toBeInTheDocument()
  })

  it('with no due reviews suggests learning new items', () => {
    renderDashboard(recordAnswer(createEmptyProgress(), 'word:朋友', true, new Date()))

    expect(screen.getByText(/teach you new items/)).toBeInTheDocument()
  })

  it("shows how far today's answers are from the daily goal", () => {
    let progress = createEmptyProgress()
    for (let index = 0; index < 5; index++) progress = recordAnswer(progress, 'word:谢谢', true, new Date())
    renderDashboard(progress)

    expect(screen.getByRole('progressbar', { name: 'Daily goal: 5 of 20 answers' })).toBeInTheDocument()
    expect(screen.getByText(/15 more to reach it/)).toBeInTheDocument()
  })

  it('offers a session of each single exercise type', () => {
    renderDashboard()

    expect(screen.getByRole('link', { name: 'Tones' })).toHaveAttribute('href', '/study/practice?type=tone-choice')
    expect(screen.getByRole('link', { name: 'Match meanings' })).toHaveAttribute('href', '/study/practice?type=match-meaning')
    expect(screen.getByRole('link', { name: 'Writing' })).toHaveAttribute('href', '/study/practice?type=writing')
  })

  it("shows today's word and opens it in the dictionary", async () => {
    renderDashboard()

    const card = (await screen.findByRole('heading', { name: "Today's Word" })).closest('div')!.parentElement!
    const link = await within(card).findByRole('link')
    expect(link.getAttribute('href')).toMatch(/^\/(vocabulary|characters)\//)
    expect(within(card).getByText(/^HSK [345]$/)).toBeInTheDocument()
  })

  it('with a course in progress leads with Continue and hides the onboarding', async () => {
    const storage = memoryStorage()
    saveCourseProgress({ hsk1: { lessons: { l1: { status: 'done', score: 1, at: '2026-01-01T00:00:00.000Z' } } } }, storage)
    const lesson = (id: string) => ({ id, title: { vi: `Bài ${id}` }, words: [], grammar: [], sentences: [], dialogue: emptyReading(), questions: [] })
    const fetchFn = createFakeFetch([
      [/select=content_id,kind/, jsonResponse([{ content_id: 'b', kind: 'course', slug: 'hsk1', version: 1 }])],
      [
        /select=content_id,data/,
        jsonResponse([{ content_id: 'b', data: { title: { vi: 'Khoá 1' }, description: { vi: 'M' }, level: 1, chapters: [{ id: 'c', title: { vi: 'C' }, lessons: [lesson('l1'), lesson('l2')] }] } }]),
      ],
    ]).fetch
    renderWithProviders(<DashboardPage />, { storage, contentConfig: { url: 'https://x.supabase.co', publishableKey: 'k' }, fetchFn })

    expect(await screen.findByRole('link', { name: 'Continue' })).toHaveAttribute('href', '/courses/hsk1/lessons/l2')
    expect(screen.queryByRole('button', { name: "I'm a beginner" })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Placement test' })).not.toBeInTheDocument()
  })
})
