import { Button } from '../../components/ui/Button.tsx'
import { Card } from '../../components/ui/Card.tsx'
import { t } from '../../i18n/index.ts'
import { StreakChip } from '../courses/components/StreakChip.tsx'
import { PinyinText } from '../dictionary/components/PinyinText.tsx'
import { ToneHanzi } from '../dictionary/components/ToneHanzi.tsx'
import { formatPinyin } from '../dictionary/dictionary.ts'
import type { StudyItem } from '../dictionary/studyItem.ts'
import { useMeaning } from '../meanings/meaningContext.ts'
import { useProgress } from '../progress/progressContext.ts'
import { getCurrentStreak } from '../progress/streak.ts'

/** Share of first-try answers needed to finish a lesson. */
export const PASS_SCORE = 0.8

type LessonSummaryProps = {
  score: number
  newWords: number
  missed: readonly StudyItem[]
  onRetry: () => void
  onExit: () => void
  /** Plan 4 wires "next lesson"; without it the button is not shown. */
  onNext?: () => void
}

export function LessonSummary({ score, newWords, missed, onRetry, onExit, onNext }: LessonSummaryProps) {
  const meanings = useMeaning()
  const { progress } = useProgress()
  const streak = getCurrentStreak(progress.activity, new Date())
  const passed = score >= PASS_SCORE
  const tiles = [
    { label: t('lesson.summary.accuracyLabel'), value: `${Math.round(score * 100)}%` },
    { label: t('lesson.summary.newWordsLabel'), value: String(newWords) },
    { label: t('lesson.summary.streak'), value: String(streak) },
  ]
  return (
    <Card className="mx-auto flex max-w-xl flex-col gap-5 sm:gap-6">
      <div className="text-center">
        <div
          aria-hidden
          className={`mx-auto mb-3 flex size-20 items-center justify-center rounded-full text-4xl ${passed ? 'bg-success-soft' : 'bg-accent-soft'}`}
        >
          {passed ? '🏆' : '💪'}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{t(passed ? 'lesson.summary.title' : 'lesson.summary.failedTitle')}</h1>
        {!passed && <p className="mt-2 text-ink-muted">{t('lesson.summary.retryHint')}</p>}
      </div>
      <dl className="grid grid-cols-3 gap-3">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-xl bg-paper px-2 py-3 text-center">
            <dd className="text-2xl font-semibold">{tile.value}</dd>
            <dt className="text-sm text-ink-muted">{tile.label}</dt>
          </div>
        ))}
      </dl>
      {missed.length > 0 && (
        <section>
          <h2 className="mb-3 font-medium">{t('lesson.summary.hard')}</h2>
          <ul className="divide-y divide-line">
            {missed.map((item) => (
              <li key={`${item.kind}:${item.entry.id}`} className="flex items-baseline gap-4 py-2">
                <ToneHanzi entry={item.entry} className="text-2xl" />
                <PinyinText pinyin={formatPinyin(item.entry)} className="text-accent-strong" />
                <span className="text-ink-muted">{meanings(item).text}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {streak > 0 && (
        <div className="flex justify-center">
          <StreakChip days={streak} />
        </div>
      )}
      <div className="flex flex-col gap-3">
        {!passed && <Button onClick={onRetry}>{t('lesson.summary.retry')}</Button>}
        {passed && onNext && <Button onClick={onNext}>{t('lesson.summary.next')}</Button>}
        <Button variant={passed && !onNext ? 'primary' : 'secondary'} onClick={onExit}>
          {t('lesson.summary.later')}
        </Button>
      </div>
    </Card>
  )
}
