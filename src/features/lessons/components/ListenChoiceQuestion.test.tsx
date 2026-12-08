import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { LessonExercise } from '../types.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import type { StudyItem } from '../../dictionary/studyItem.ts'
import { ListenChoiceQuestion } from './ListenChoiceQuestion.tsx'

const speech = vi.hoisted(() => ({ canSpeak: vi.fn(() => true), speak: vi.fn() }))
vi.mock('../../speech/speech.ts', () => ({ ...speech, SLOW_RATE: 0.6 }))

const word = (hanzi: string, pinyin: string, meaning: string): StudyItem => ({
  kind: 'word',
  entry: { id: hanzi, hanzi, pinyin, meanings: { en: [meaning] }, hskLevel: 1 } as never,
})
const [a, b, c, d] = [word('你好', 'nǐ hǎo', 'hello'), word('谢谢', 'xiè xie', 'thanks'), word('再见', 'zài jiàn', 'bye'), word('学校', 'xué xiào', 'school')]
const exercise: Extract<LessonExercise, { type: 'listen-choice' }> = { type: 'listen-choice', item: b, options: [a, b, c, d] }

beforeEach(() => {
  speech.canSpeak.mockReturnValue(true)
  speech.speak.mockClear()
})

describe('ListenChoiceQuestion', () => {
  it('speaks the answer, and a right pick says so then continues with true', async () => {
    const user = userEvent.setup()
    const onAnswer = vi.fn()
    renderWithProviders(<ListenChoiceQuestion exercise={exercise} onAnswer={onAnswer} />)
    expect(speech.speak).toHaveBeenCalledWith('谢谢')

    await user.click(screen.getByRole('button', { name: /谢谢/ }))
    expect(screen.getByText('Correct!')).toBeInTheDocument()
    expect(onAnswer).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(onAnswer).toHaveBeenCalledWith(true)
  })

  it('a wrong pick shows the answer and answers false', async () => {
    const user = userEvent.setup()
    const onAnswer = vi.fn()
    renderWithProviders(<ListenChoiceQuestion exercise={exercise} onAnswer={onAnswer} />)
    await user.click(screen.getByRole('button', { name: /再见/ }))
    expect(screen.getByText('Correct answer')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(onAnswer).toHaveBeenCalledWith(false)
  })

  it('without a voice there are no listen buttons', () => {
    speech.canSpeak.mockReturnValue(false)
    renderWithProviders(<ListenChoiceQuestion exercise={exercise} onAnswer={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Listen again' })).not.toBeInTheDocument()
    expect(speech.speak).not.toHaveBeenCalled()
  })
})
