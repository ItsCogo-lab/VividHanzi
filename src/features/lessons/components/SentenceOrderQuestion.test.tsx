import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { LessonExercise } from '../types.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { SentenceOrderQuestion } from './SentenceOrderQuestion.tsx'

const speech = vi.hoisted(() => ({ canSpeak: vi.fn(() => false), speak: vi.fn() }))
vi.mock('../../speech/speech.ts', () => ({ ...speech, SLOW_RATE: 0.6 }))

const sentence = {
  words: [{ text: '我' }, { text: '爱' }, { text: '你' }, { text: '。' }],
  translation: { vi: 'Anh yêu em', en: 'I love you' },
}
const exercise: Extract<LessonExercise, { type: 'sentence-order' }> = { type: 'sentence-order', sentence, tiles: ['你', '我', '他', '爱'], listen: false }
const twins: Extract<LessonExercise, { type: 'sentence-order' }> = {
  type: 'sentence-order',
  sentence: { words: [{ text: '好' }, { text: '好' }], translation: { vi: '', en: 'good good' } },
  tiles: ['好', '好'],
  listen: false,
}

async function pick(user: ReturnType<typeof userEvent.setup>, ...tiles: string[]) {
  for (const tile of tiles) await user.click(within(screen.getByRole('list', { name: 'Word bank' })).getAllByRole('button', { name: tile })[0]!)
}

describe('SentenceOrderQuestion', () => {
  it('right order is correct; tapping a placed tile takes it back', async () => {
    const user = userEvent.setup()
    const onAnswer = vi.fn()
    renderWithProviders(<SentenceOrderQuestion exercise={exercise} onAnswer={onAnswer} />)
    expect(screen.getByText('I love you')).toBeInTheDocument()
    await pick(user, '他')
    await user.click(within(screen.getByRole('list', { name: 'Your answer' })).getByRole('button', { name: '他' }))
    expect(within(screen.getByRole('list', { name: 'Your answer' })).queryAllByRole('button')).toHaveLength(0)

    await pick(user, '我', '爱', '你')
    await user.click(screen.getByRole('button', { name: 'Check' }))
    expect(screen.getByText('Correct!')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(onAnswer).toHaveBeenCalledWith(true)
  })

  it('a distractor tile is wrong and the right sentence is shown', async () => {
    const user = userEvent.setup()
    const onAnswer = vi.fn()
    renderWithProviders(<SentenceOrderQuestion exercise={exercise} onAnswer={onAnswer} />)
    await pick(user, '我', '爱', '他')
    await user.click(screen.getByRole('button', { name: 'Check' }))
    expect(screen.getByText('Not quite')).toBeInTheDocument()
    expect(screen.getByText('我爱你。')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(onAnswer).toHaveBeenCalledWith(false)
  })

  it('two identical tiles are interchangeable', async () => {
    const user = userEvent.setup()
    renderWithProviders(<SentenceOrderQuestion exercise={twins} onAnswer={() => {}} />)
    await pick(user, '好', '好')
    await user.click(screen.getByRole('button', { name: 'Check' }))
    expect(screen.getByText('Correct!')).toBeInTheDocument()
  })

  it('reads a tile aloud when it is put on the line, not when it is taken back', async () => {
    speech.canSpeak.mockReturnValue(true)
    speech.speak.mockClear()
    const user = userEvent.setup()
    renderWithProviders(<SentenceOrderQuestion exercise={exercise} onAnswer={() => {}} />)
    await pick(user, '爱')
    expect(speech.speak).toHaveBeenCalledWith('爱')
    await user.click(within(screen.getByRole('list', { name: 'Your answer' })).getByRole('button', { name: '爱' }))
    expect(speech.speak).toHaveBeenCalledTimes(1)
    speech.canSpeak.mockReturnValue(false)
  })

  it('Check needs at least one tile', () => {
    renderWithProviders(<SentenceOrderQuestion exercise={exercise} onAnswer={() => {}} />)
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled()
  })
})
