import { Button } from '../../components/ui/Button.tsx'
import { Card } from '../../components/ui/Card.tsx'
import { t } from '../../i18n/index.ts'
import { PinyinText } from '../dictionary/components/PinyinText.tsx'
import { ToneHanzi } from '../dictionary/components/ToneHanzi.tsx'
import { formatPinyin } from '../dictionary/dictionary.ts'
import type { StudyItem } from '../dictionary/studyItem.ts'
import { useMeaning } from '../meanings/meaningContext.ts'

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
  const passed = score >= PASS_SCORE
  return (
    <Card className="mx-auto flex max-w-xl flex-col gap-4 sm:gap-6">
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight">{t(passed ? 'lesson.summary.title' : 'lesson.summary.failedTitle')}</h1>
        <p className="mt-2 text-ink-muted">{t('lesson.summary.newWords', { count: newWords })}</p>
        <p className="text-lg">{t('lesson.summary.accuracy', { percent: Math.round(score * 100) })}</p>
        {!passed && <p className="mt-2 text-ink-muted">{t('lesson.summary.retryHint')}</p>}
      </div>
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
      <div className="grid gap-3 sm:grid-cols-2">
        {passed ? onNext && <Button onClick={onNext}>{t('lesson.summary.next')}</Button> : <Button onClick={onRetry}>{t('lesson.summary.retry')}</Button>}
        <Button variant="secondary" onClick={onExit}>
          {t('lesson.summary.later')}
        </Button>
      </div>
    </Card>
  )
}
