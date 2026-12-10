import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useCanSpeak } from './useCanSpeak.ts'

afterEach(() => vi.unstubAllGlobals())

it('turns true when the Chinese voices arrive after the first render (Chrome)', () => {
  let voices: { lang: string }[] = []
  const listeners: (() => void)[] = []
  vi.stubGlobal('speechSynthesis', {
    getVoices: () => voices,
    addEventListener: (_: string, fn: () => void) => listeners.push(fn),
    removeEventListener() {},
  })
  const { result } = renderHook(() => useCanSpeak())
  expect(result.current).toBe(false)
  voices = [{ lang: 'zh-CN' }]
  act(() => listeners.forEach((fn) => fn()))
  expect(result.current).toBe(true)
})
