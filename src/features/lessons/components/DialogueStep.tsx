import { Button } from '../../../components/ui/Button.tsx'
import { HanziText } from '../../../components/ui/HanziText.tsx'
import { t } from '../../../i18n/index.ts'
import { toReading, type ReadingContent } from '../../content/reading.ts'
import { ReadingView } from '../../readings/components/ReadingView.tsx'
import { useSettings } from '../../settings/settingsContext.ts'
import { useEffect, useState } from 'react'
import { canSpeak, speakLines, stopSpeaking } from '../../speech/speech.ts'
import { SpeakButtons } from './SpeakButtons.tsx'

/** The lesson's dialogue as a reading (tap a word for its meaning), with a listen button per line. */
export function DialogueStep({ content, onContinue }: { content: ReadingContent; onContinue: () => void }) {
  const { meaningLanguage } = useSettings().settings
  const textOf = (s: { words: { text: string }[] }) => s.words.map((w) => w.text).join('')
  const turns = content.paragraphs.flatMap((paragraph) =>
    paragraph.sentences.map((s) => ({ text: textOf(s), speaker: paragraph.speaker ? textOf(paragraph.speaker) : '' })),
  )
  const lines = turns.map((turn) => turn.text)
  const [playing, setPlaying] = useState(false)
  // Leaving the step stops the reading
  useEffect(() => () => stopSpeaking(), [])
  return (
    <div className="flex flex-col gap-4">
      <ReadingView reading={toReading(content, meaningLanguage)} />
      {canSpeak() && turns.length > 1 && (
        <div>
          <Button
            variant="secondary"
            onClick={() => {
              if (playing) {
                stopSpeaking()
                setPlaying(false)
                return
              }
              setPlaying(true)
              speakLines(turns, () => setPlaying(false))
            }}
          >
            <span aria-hidden="true">{playing ? '⏹' : '🔊'}</span> {t(playing ? 'lesson.stopListening' : 'lesson.listenDialogue')}
          </Button>
        </div>
      )}
      <ul aria-label={t('lesson.dialogueLines')} className="flex flex-col gap-2">
        {lines.map((line, index) => (
          <li key={index} className="flex items-center justify-between gap-3">
            <HanziText className="text-lg">{line}</HanziText>
            <SpeakButtons text={line} />
          </li>
        ))}
      </ul>
      <div className="sticky bottom-(--mobile-nav-height) w-full md:bottom-0 bg-paper py-2">
        <Button className="min-h-11 w-full" onClick={onContinue}>
          {t('practice.continue')}
        </Button>
      </div>
    </div>
  )
}
