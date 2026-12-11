import { describe, expect, it, vi } from 'vitest'
import { watchRegistration } from './serviceWorker.ts'

function fakeWorker(state = 'installing') {
  return Object.assign(new EventTarget(), { state }) as unknown as ServiceWorker & { state: string }
}
function fakeRegistration(fields: { waiting?: ServiceWorker; installing?: ServiceWorker }) {
  return Object.assign(new EventTarget(), { waiting: null, installing: null, ...fields }) as unknown as ServiceWorkerRegistration
}

describe('watchRegistration', () => {
  it('reports a worker already waiting when the page has a controller', () => {
    const waiting = fakeWorker('installed')
    const onWaiting = vi.fn()
    watchRegistration(fakeRegistration({ waiting }), true, onWaiting)
    expect(onWaiting).toHaveBeenCalledWith(waiting)
  })

  it('reports a newly installed worker', () => {
    const installing = fakeWorker()
    const registration = fakeRegistration({ installing })
    const onWaiting = vi.fn()
    watchRegistration(registration, true, onWaiting)
    registration.dispatchEvent(new Event('updatefound'))
    installing.state = 'installed'
    installing.dispatchEvent(new Event('statechange'))
    expect(onWaiting).toHaveBeenCalledWith(installing)
  })

  it('stays quiet on the very first install', () => {
    const installing = fakeWorker()
    const registration = fakeRegistration({ installing, waiting: fakeWorker('installed') })
    const onWaiting = vi.fn()
    watchRegistration(registration, false, onWaiting)
    registration.dispatchEvent(new Event('updatefound'))
    installing.state = 'installed'
    installing.dispatchEvent(new Event('statechange'))
    expect(onWaiting).not.toHaveBeenCalled()
  })
})
