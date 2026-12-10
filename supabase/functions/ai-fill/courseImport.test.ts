import { describe, expect, it } from 'vitest'
import { buildOutlineRequest, parseCourseOutlineRequest, parseOutlineReply } from './courseImport'

const wrap = (content: string) => ({ choices: [{ message: { content } }] })
const reply = (o: unknown) => wrap(JSON.stringify(o))

describe('parseCourseOutlineRequest', () => {
  const ok = { kind: 'course_outline', digest: '[p1] abc', pageCount: 146 }
  it('accepts a valid body', () => {
    expect(parseCourseOutlineRequest(ok)).toEqual({ ok: true, kind: 'course_outline', digest: '[p1] abc', pageCount: 146 })
  })
  it.each([
    ['empty digest', { ...ok, digest: '' }],
    ['digest too long', { ...ok, digest: 'a'.repeat(40001) }],
    ['non-integer pageCount', { ...ok, pageCount: 1.5 }],
    ['string pageCount', { ...ok, pageCount: '5' }],
    ['pageCount 0', { ...ok, pageCount: 0 }],
    ['pageCount 2001', { ...ok, pageCount: 2001 }],
    ['null', null],
  ])('rejects %s', (_n, body) => {
    expect(parseCourseOutlineRequest(body)).toEqual({ ok: false, status: 400, error: 'bad_request' })
  })
  it('accepts the 40000 and 2000 limits', () => {
    expect(parseCourseOutlineRequest({ ...ok, digest: 'a'.repeat(40000), pageCount: 2000 }).ok).toBe(true)
  })
})

describe('buildOutlineRequest', () => {
  it('uses max_tokens 4000, json mode by default, digest and page count in the user message', () => {
    const r = buildOutlineRequest('[p1] hello', 146, 'm')
    expect(r.max_tokens).toBe(4000)
    expect(r.response_format).toEqual({ type: 'json_object' })
    const user = r.messages[1].content
    expect(user).toContain('[p1] hello')
    expect(user).toContain('146')
  })
  it('omits response_format with jsonMode false', () => {
    expect('response_format' in buildOutlineRequest('x', 1, 'm', { jsonMode: false })).toBe(false)
  })
})

describe('parseOutlineReply', () => {
  const good = {
    chapters: [{ title: '  Chào hỏi  ', lessons: [{ title: ' Bài 1 ', from: 3, to: 10 }, { title: 'Bài 2', from: 11, to: 146 }] }],
    skipped: [{ title: 'Lời nói đầu', from: 1, to: 2 }],
  }
  it('reads a valid reply and trims names', () => {
    expect(parseOutlineReply(reply(good), 146)).toEqual({
      chapters: [{ title: 'Chào hỏi', lessons: [{ title: 'Bài 1', from: 3, to: 10 }, { title: 'Bài 2', from: 11, to: 146 }] }],
      skipped: [{ title: 'Lời nói đầu', from: 1, to: 2 }],
    })
  })
  it('caps names at 200 characters', () => {
    const out = parseOutlineReply(reply({ chapters: [{ title: 'c'.repeat(300), lessons: [{ title: 'l'.repeat(300), from: 1, to: 2 }] }] }), 146)
    expect(out?.chapters[0].title).toHaveLength(200)
    expect(out?.chapters[0].lessons[0].title).toHaveLength(200)
  })
  it('drops broken lessons and chapters left empty', () => {
    const out = parseOutlineReply(
      reply({
        chapters: [
          {
            title: 'A',
            lessons: [
              { title: 'ok', from: 1, to: 5 },
              { title: 'zero', from: 0, to: 5 },
              { title: 'big', from: 1, to: 200 },
              { title: 'rev', from: 9, to: 3 },
              { title: 'frac', from: 1.5, to: 3 },
              { title: 'str', from: '1', to: 3 },
              { title: '   ', from: 1, to: 3 },
            ],
          },
          { title: 'B', lessons: [{ title: 'bad', from: 0, to: 1 }] },
        ],
      }),
      146,
    )
    expect(out).toEqual({ chapters: [{ title: 'A', lessons: [{ title: 'ok', from: 1, to: 5 }] }], skipped: [] })
  })
  it('returns null when no chapter survives', () => {
    expect(parseOutlineReply(reply({ chapters: [{ title: 'B', lessons: [{ title: 'x', from: 0, to: 1 }] }] }), 146)).toBeNull()
    expect(parseOutlineReply(reply({ chapters: [] }), 146)).toBeNull()
  })
  it('reads fenced JSON and rejects non-JSON', () => {
    expect(parseOutlineReply(wrap('```json\n' + JSON.stringify(good) + '\n```'), 146)?.chapters).toHaveLength(1)
    expect(parseOutlineReply(wrap('sorry, no'), 146)).toBeNull()
    expect(parseOutlineReply({}, 146)).toBeNull()
  })
})
