import { useEffect, useRef } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import { Card } from '../../../components/ui/Card.tsx'
import { t } from '../../../i18n/index.ts'
import { ExerciseTypesChoice } from '../../settings/components/ExerciseTypesChoice.tsx'

/**
 * Before a Study session: one tap starts with the saved exercise types; the
 * choice is folded away. It is the Settings one, so it is remembered.
 */
export function SessionStart({ onStart }: { onStart: () => void }) {
  const startRef = useRef<HTMLButtonElement>(null)
  // Enter starts right away with the same types as last time
  useEffect(() => startRef.current?.focus(), [])

  return (
    <Card className="mx-auto flex max-w-xl flex-col gap-4">
      <Button ref={startRef} onClick={onStart} className="w-full py-4 text-lg">
        {t('practice.start.button')}
      </Button>
      <details>
        <summary className="cursor-pointer text-ink-muted">{t('practice.start.choose')}</summary>
        <div className="mt-3 flex flex-col gap-4">
          <ExerciseTypesChoice legend={<span className="text-lg font-semibold text-ink">{t('practice.start.title')}</span>} />
          <p className="text-sm text-ink-muted">{t('practice.start.hint')}</p>
        </div>
      </details>
    </Card>
  )
}
