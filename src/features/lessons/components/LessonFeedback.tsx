import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import { t } from '../../../i18n/index.ts'
import { SpeakButtons } from './SpeakButtons.tsx'

type LessonFeedbackProps = {
  correct: boolean
  /** The right answer, in full. */
  answer: ReactNode
  translation?: string
  /** What "listen again" reads; no buttons without it. */
  speakText?: string
  onContinue: () => void
}

/** Shown right after an answer: right or wrong, the answer, its translation, listen again, "Continue". */
export function LessonFeedback({ correct, answer, translation, speakText, onContinue }: LessonFeedbackProps) {
  const continueRef = useRef<HTMLButtonElement>(null)
  const feedbackId = useId()
  useEffect(() => {
    continueRef.current?.focus()
    navigator.vibrate?.(correct ? 30 : [60, 40, 60])
  }, [correct])

  return (
    <div className="sticky bottom-(--mobile-nav-height) flex flex-col items-center gap-3 border-t border-line bg-surface pt-4 pb-2 text-center md:bottom-0">
      <div id={feedbackId}>
        <p className={`text-lg font-semibold ${correct ? 'text-success' : 'text-danger'}`}>
          {t(correct ? 'practice.choice.correct' : 'practice.choice.incorrect')}
        </p>
        {!correct && <p className="mt-1 text-sm text-ink-muted">{t('lesson.correctAnswer')}</p>}
        <p className="mt-1 text-xl">{answer}</p>
        {translation && <p className="mt-1 text-ink-muted">{translation}</p>}
      </div>
      {speakText && <SpeakButtons text={speakText} />}
      <Button ref={continueRef} aria-describedby={feedbackId} className="min-h-11 w-full" onClick={onContinue}>
        {t('practice.continue')}
      </Button>
    </div>
  )
}
