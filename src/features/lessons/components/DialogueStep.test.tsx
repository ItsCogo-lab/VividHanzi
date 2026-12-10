import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { DialogueStep } from './DialogueStep.tsx'

const speech = vi.hoisted(() => ({ canSpeak: vi.fn(() => true), speak: vi.fn(), speakLines: vi.fn(), stopSpeaking: vi.fn() }))
vi.mock('../../speech/speech.ts', () => ({ ...speech, SLOW_RATE: 0.6 }))

const w = (text: string) => ({ words: [{ text }], translation: { vi: 'x' } })
const content = {
  title: w('对话'),
  level: null,
  tags: [],
  paragraphs: [
    { speaker: w('王'), sentences: [w('你好')] },
    { speaker: w('李'), sentences: [w('你好！')] },
  ],
  questions: [],
  vocabulary: [],
}

beforeEach(() => {
  speech.canSpeak.mockReturnValue(true)
  speech.speakLines.mockClear()
  speech.stopSpeaking.mockClear()
})

describe('DialogueStep', () => {
  it('reads the whole dialogue with its speakers, and stops on a second tap', async () => {
    const user = userEvent.setup()
    renderWithProviders(<DialogueStep content={content as never} onContinue={() => {}} />)
    await user.click(screen.getByRole('button', { name: /Listen to the whole dialogue/ }))
    expect(speech.speakLines).toHaveBeenCalledWith(
      [
        { text: '你好', speaker: '王' },
        { text: '你好！', speaker: '李' },
      ],
      expect.any(Function),
    )
    await user.click(screen.getByRole('button', { name: /Stop/ }))
    expect(speech.stopSpeaking).toHaveBeenCalled()
  })

  it('has no whole-dialogue button without a voice', () => {
    speech.canSpeak.mockReturnValue(false)
    renderWithProviders(<DialogueStep content={content as never} onContinue={() => {}} />)
    expect(screen.queryByRole('button', { name: /Listen to the whole dialogue/ })).not.toBeInTheDocument()
  })
})
