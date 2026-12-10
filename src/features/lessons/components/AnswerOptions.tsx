import type { ReactNode } from 'react'
import { t } from '../../../i18n/index.ts'
import { getOptionState, useChoiceShortcuts } from '../../practice/choiceState.ts'
import { OptionButton } from '../../practice/components/ChoiceParts.tsx'

export type AnswerOption = {
  key: string
  correct: boolean
  selected: boolean
  content: ReactNode
  select: () => void
}

/** The option list shared by the lesson's choice questions: graded on tap, keys 1-4 and Enter work. */
export function AnswerOptions({ options, answered, onContinue }: { options: AnswerOption[]; answered: boolean; onContinue: () => void }) {
  useChoiceShortcuts(options.length, answered, (index) => options[index]?.select(), onContinue)
  return (
    <ul aria-label={t('practice.choice.options')} className="grid gap-3 sm:grid-cols-2">
      {options.map((option, index) => (
        <li key={option.key}>
          <OptionButton
            shortcut={String(index + 1)}
            state={getOptionState(answered, option.correct, option.selected)}
            disabled={answered}
            tall
            onSelect={option.select}
          >
            {option.content}
          </OptionButton>
        </li>
      ))}
    </ul>
  )
}
