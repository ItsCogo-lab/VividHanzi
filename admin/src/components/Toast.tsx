import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { text } from '../text.ts'

type Kind = 'success' | 'error'
type ToastItem = { id: number; kind: Kind; message: string }
type Toasts = { success: (message: string) => void; error: (message: string) => void }

const MAX_TOASTS = 3
const SUCCESS_MS = 4000
const ToastContext = createContext<Toasts | null>(null)
const COLORS: Record<Kind, string> = {
  success: 'bg-status-published text-status-published-ink',
  error: 'bg-status-changes text-status-changes-ink',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const nextId = useRef(0)
  const add = useCallback((kind: Kind, message: string) => {
    setItems((list) => [...list, { id: nextId.current++, kind, message }].slice(-MAX_TOASTS))
  }, [])
  const toasts = useMemo<Toasts>(() => ({ success: (m) => add('success', m), error: (m) => add('error', m) }), [add])
  const remove = useCallback((id: number) => setItems((list) => list.filter((t) => t.id !== id)), [])

  return (
    <ToastContext.Provider value={toasts}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        <div role="status" aria-label={text.toast.successRegion} className="flex flex-col gap-2">
          {items.filter((t) => t.kind === 'success').map((t) => <ToastView key={t.id} item={t} onClose={remove} />)}
        </div>
        <div role="alert" aria-label={text.toast.errorRegion} className="flex flex-col gap-2">
          {items.filter((t) => t.kind === 'error').map((t) => <ToastView key={t.id} item={t} onClose={remove} />)}
        </div>
      </div>
    </ToastContext.Provider>
  )
}

function ToastView({ item, onClose }: { item: ToastItem; onClose: (id: number) => void }) {
  const [paused, setPaused] = useState(false)
  const { id, kind } = item
  // Only success toasts expire; hover/focus pauses, leaving restarts the full 4s.
  useEffect(() => {
    if (kind !== 'success' || paused) return
    const timer = setTimeout(() => onClose(id), SUCCESS_MS)
    return () => clearTimeout(timer)
  }, [id, kind, paused, onClose])

  return (
    <div
      className={`flex items-start gap-3 rounded-md px-4 py-3 text-sm shadow-lg ${COLORS[kind]}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span>{item.message}</span>
      <button type="button" aria-label={text.toast.close} className="ml-auto" onClick={() => onClose(id)}>
        ✕
      </button>
    </div>
  )
}

export function useToast(): Toasts {
  const toasts = useContext(ToastContext)
  if (!toasts) throw new Error('useToast must be used inside <ToastProvider>')
  return toasts
}
