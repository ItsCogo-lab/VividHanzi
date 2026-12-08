import { describe, expect, it } from 'vitest'
import { buildChatRequest, parseChatReply } from './provider.ts'

const asked = new Set(['a', 'b'])
const reply = (content: unknown) => ({ choices: [{ message: { content } }] })
const json = '{"items":[{"id":"a","vi":"xin chào"},{"id":"b","vi":"tốt"}]}'

describe('buildChatRequest', () => {
  it('builds a JSON-mode request with the items', () => {
    const items = [{ id: 'a', zh: '你好', pinyin: 'nǐ hǎo' }]
    const r = buildChatRequest('reading', items, 'deepseek-chat')
    expect(r.model).toBe('deepseek-chat')
    expect(r.max_tokens).toBe(4000)
    expect(r.response_format).toEqual({ type: 'json_object' })
    expect(r.messages[0].role).toBe('system')
    expect(r.messages[1]).toEqual({ role: 'user', content: JSON.stringify({ items }) })
  })
})

describe('parseChatReply', () => {
  const out = [{ id: 'a', vi: 'xin chào' }, { id: 'b', vi: 'tốt' }]
  it('reads plain, fenced and surrounded JSON', () => {
    expect(parseChatReply(reply(json), asked)).toEqual(out)
    expect(parseChatReply(reply('```json\n' + json + '\n```'), asked)).toEqual(out)
    expect(parseChatReply(reply('Đây là kết quả: ' + json + ' Hết.'), asked)).toEqual(out)
  })
  it('drops unknown ids and blank vi, trims and caps vi', () => {
    const c = JSON.stringify({ items: [{ id: 'z', vi: 'x' }, { id: 'a', vi: '  ' }, { id: 'b', vi: ' ' + 'v'.repeat(600) + ' ' }, { id: 'a', vi: 5 }] })
    expect(parseChatReply(reply(c), asked)).toEqual([{ id: 'b', vi: 'v'.repeat(500) }])
  })
  it('returns null for garbage or missing choices', () => {
    expect(parseChatReply(reply('không có json'), asked)).toBeNull()
    expect(parseChatReply(reply('{"foo":1}'), asked)).toBeNull()
    expect(parseChatReply(reply(null), asked)).toBeNull()
    expect(parseChatReply({}, asked)).toBeNull()
    expect(parseChatReply(null, asked)).toBeNull()
  })
})
