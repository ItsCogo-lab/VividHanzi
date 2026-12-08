import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { AdminAuthContext, type AdminAuthValue } from '../auth/adminAuthContext.ts'
import { createFakeSupabase } from '../test/fakeSupabase.ts'
import { AiFillButton } from './AiFillButton.tsx'

const blanks = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `v${i}`, zh: '字' }))

function renderButton(n: number, handlers: Array<(items: { id: string }[]) => { data?: unknown; error?: unknown }>, onResults = (r: { id: string; vi: string }[]) => r.length) {
  let call = 0
  const fake = createFakeSupabase({})
  fake.functions.invoke = (async (_n: string, o: { body: { items: { id: string }[] } }) => handlers[call++]!(o.body.items)) as typeof fake.functions.invoke
  const auth = { status: 'ready', client: fake, userId: 'me', email: 'e', role: 'teacher' } as unknown as AdminAuthValue
  const wrap = ({ children }: { children: ReactNode }) => <AdminAuthContext value={auth}>{children}</AdminAuthContext>
  render(<AiFillButton kind="reading" blanks={blanks(n)} onResults={onResults} />, { wrapper: wrap })
  return { calls: () => call }
}
const ok = (items: { id: string }[]) => ({ data: { items: items.map((i) => ({ id: i.id, vi: 'x' })) } })
const failWith = (code: string) => () => ({ error: Object.assign(new Error('x'), { context: new Response(JSON.stringify({ error: code }), { status: 429 }) }) })

describe('AiFillButton', () => {
  it('is disabled with a hint when nothing is blank', () => {
    renderButton(0, [])
    expect(screen.getByRole('button', { name: 'AI điền giúp' })).toBeDisabled()
    expect(screen.getByText('Không còn ô tiếng Việt nào trống')).toBeInTheDocument()
  })

  it('keeps what earlier batches filled when a later one hits the daily limit', async () => {
    const user = userEvent.setup()
    const applied: number[] = []
    const { calls } = renderButton(450, [ok, failWith('daily_limit')], (r) => (applied.push(r.length), r.length))
    await user.click(screen.getByRole('button', { name: 'AI điền giúp' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Đã hết lượt AI hôm nay.')
    expect(applied).toEqual([200])
    expect(calls()).toBe(2)
    expect(screen.getByRole('status')).toHaveTextContent('Đã điền 200/450 ô')
    expect(screen.getByRole('button', { name: 'AI điền giúp' })).toBeEnabled()
  })

  it('says AI is not configured', async () => {
    const user = userEvent.setup()
    renderButton(3, [failWith('no_provider')])
    await user.click(screen.getByRole('button', { name: 'AI điền giúp' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa cấu hình AI (admin vào trang AI).')
  })
})
