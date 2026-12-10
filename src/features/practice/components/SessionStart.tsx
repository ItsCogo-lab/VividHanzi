import { useEffect, useRef } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import { Card } from '../../../components/ui/Card.tsx'
import { t } from '../../../i18n/index.ts'
import { ExerciseTypesChoice } from '../../settings/components/ExerciseTypesChoice.tsx'

/**
 * Before a Study session: one tap starts with the saved exercise types; the
 * choice is folded away. It is the Settings one, so it is remembered.
 */
export function SessionStart({ onStart, chooseOpen = false }: { onStart: () => void; /** Arrived to pick other types: the list is open and Start has no focus. */ chooseOpen?: boolean }) {
  const startRef = useRef<HTMLButtonElement>(null)
  // Enter starts right away with the same types as last time
  useEffect(() => {
    if (!chooseOpen) startRef.current?.focus()
  }, [chooseOpen])

  return (
    <Card className="mx-auto flex max-w-xl flex-col gap-4">
      <Button ref={startRef} onClick={onStart} className="w-full py-4 text-lg">
        {t('practice.start.button')}
      </Button>
      <details open={chooseOpen || undefined}>
        <summary className="flex min-h-11 cursor-pointer items-center text-ink-muted">{t('practice.start.choose')}</summary>
        <div className="mt-3 flex flex-col gap-4">
          <ExerciseTypesChoice legend={<span className="text-lg font-semibold text-ink">{t('practice.start.title')}</span>} />
          <p className="text-sm text-ink-muted">{t('practice.start.hint')}</p>
        </div>
      </details>
    </Card>
  )
}
