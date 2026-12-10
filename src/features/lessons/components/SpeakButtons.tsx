import { t } from '../../../i18n/index.ts'
import { SLOW_RATE, speak } from '../../speech/speech.ts'
import { SpeakerIcon } from '../../speech/SpeakerIcon.tsx'
import { useCanSpeak } from '../../speech/useCanSpeak.ts'

const BUTTON = 'flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line bg-surface px-3 text-xl hover:bg-accent-soft'

/** Listen and listen slowly. Nothing at all when the device has no Chinese voice. */
export function SpeakButtons({ text, className = '' }: { text: string; className?: string }) {
  if (!useCanSpeak()) return null
  return (
    <div className={`flex gap-2 ${className}`}>
      <button type="button" className={BUTTON} aria-label={t('lesson.listen')} onClick={() => speak(text)}>
        <SpeakerIcon />
      </button>
      <button type="button" className={BUTTON} aria-label={t('lesson.listenSlow')} onClick={() => speak(text, { rate: SLOW_RATE })}>
        <SpeakerIcon slow />
        <span className="ml-1 text-sm font-semibold">0.6×</span>
      </button>
    </div>
  )
}
