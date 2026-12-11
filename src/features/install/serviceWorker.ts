import { useSyncExternalStore } from 'react'

let waitingUpdate: (() => void) | null = null
const listeners = new Set<() => void>()

/** Stores the function that applies the waiting update (null when none waits). */
export function setWaitingUpdate(apply: (() => void) | null) {
  waitingUpdate = apply
  listeners.forEach((l) => l())
}

/** The function that applies the waiting update, or null when none waits. */
export function useWaitingUpdate(): (() => void) | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => waitingUpdate,
  )
}

/** Calls onWaiting for a worker that is waiting or becomes installed; never on the first install. */
export function watchRegistration(
  registration: ServiceWorkerRegistration,
  hasController: boolean,
  onWaiting: (worker: ServiceWorker) => void,
) {
  if (!hasController) return
  if (registration.waiting) onWaiting(registration.waiting)
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed') onWaiting(worker)
    })
  })
}

export function registerServiceWorker() {
  const base = import.meta.env.BASE_URL
  navigator.serviceWorker
    .register(`${base}sw.js`, { scope: base })
    .then((registration) =>
      watchRegistration(registration, navigator.serviceWorker.controller !== null, (worker) =>
        setWaitingUpdate(() => {
          // Reload once, and only after the learner asked for it
          navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
          worker.postMessage({ type: 'SKIP_WAITING' })
        }),
      ),
    )
    .catch(() => {}) // the app works without a service worker
}
