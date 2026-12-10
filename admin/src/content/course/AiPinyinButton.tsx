import { useEffect, useRef, useState } from 'react'
import { Button } from '../../../../src/components/ui/Button.tsx'
import { useToast } from '../../components/toastContext.ts'
import { aiErrorMessage } from '../../ai/aiApi.ts'
import { text } from '../../text.ts'

const t = text.course.checks

/** `run` asks the AI batch by batch, saves, and reports how many places are fixed so far; it throws on an AI error. */
export function AiPinyinButton({ n, run, disabled = false }: { n: number; run: (onProgress: (done: number) => void) => Promise<void>; disabled?: boolean }) {
  const toast = useToast()
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  // Leaving stops the AI: ask first (the browser shows its own wording)
  useEffect(() => {
    if (!running) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [running])
  if (n === 0 && !running) return null

  const start = async () => {
    // n shrinks as items are marked seen: keep the starting total
    const total = n
    let done = 0
    setRunning(true)
    setProgress(t.aiPinyinWorking(0, total))
    try {
      await run((d) => {
        done = d
        if (mounted.current) setProgress(t.aiPinyinWorking(d, total))
      })
      if (mounted.current) toast.success(t.aiPinyinDone(done, total))
    } catch (e) {
      if (mounted.current) {
        if (done > 0) toast.success(t.aiPinyinDone(done, total))
        toast.error(aiErrorMessage(e))
      }
    } finally {
      if (mounted.current) {
        setRunning(false)
        setProgress(null)
      }
    }
  }

  return (
    <div className="mt-1 flex flex-col gap-1">
      <Button variant="secondary" disabled={running || disabled} aria-busy={running} onClick={() => void start()}>
        {t.aiPinyin(n)}
      </Button>
      {progress && (
        <p role="status" className="text-sm text-ink-muted">
          {progress}
        </p>
      )}
    </div>
  )
}
