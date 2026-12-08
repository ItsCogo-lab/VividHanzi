import { t } from '../../../i18n/index.ts'
import { canSpeak, SLOW_RATE, speak } from '../../speech/speech.ts'

const BUTTON = 'flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line bg-surface px-3 text-xl hover:bg-accent-soft'

/** Listen and listen slowly. Nothing at all when the device has no Chinese voice. */
export function SpeakButtons({ text, className = '' }: { text: string; className?: string }) {
  if (!canSpeak()) return null
  return (
    <div className={`flex gap-2 ${className}`}>
      <button type="button" className={BUTTON} aria-label={t('lesson.listen')} onClick={() => speak(text)}>
        <span aria-hidden="true">🔊</span>
      </button>
      <button type="button" className={BUTTON} aria-label={t('lesson.listenSlow')} onClick={() => speak(text, { rate: SLOW_RATE })}>
        <span aria-hidden="true">🐢</span>
      </button>
    </div>
  )
}
