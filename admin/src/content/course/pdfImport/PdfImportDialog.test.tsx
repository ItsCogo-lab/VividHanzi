import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { primaryButtons } from '../../../test/primaryButtons.ts'
import { AiFillError } from '../../../ai/aiApi.ts'
import type { PdfBook } from './pdfPages.ts'

const readPdf = vi.fn()
const callCourseOutline = vi.fn()
vi.mock('./readPdf.ts', () => ({ readPdf: (file: File) => readPdf(file) }))
vi.mock('../../../ai/aiApi.ts', async (original) => ({
  ...(await original<typeof import('../../../ai/aiApi.ts')>()),
  callCourseOutline: (...args: unknown[]) => callCourseOutline(...args),
}))

import { PdfImportDialog } from './PdfImportDialog.tsx'

const WORDS = 'alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima mike november oscar papa quebec romeo sierra tango'.split(' ')
// Distinct per page: identical lines on many pages would be cleaned away as running headers
const textPage = (n: number) => [`Nội dung riêng ${WORDS[n - 1]} 汉语 của trang`]
const book = (pages: string[][]): PdfBook => ({ fileName: 'sach.pdf', title: '', author: '', pages, bookmarks: [] })
const outline = {
  chapters: [{ title: 'Chương một', lessons: [{ title: 'Bài một', from: 1, to: 4 }, { title: 'Bài hai', from: 5, to: 8 }] }],
  skipped: [{ title: 'Phụ lục', from: 5, to: 17 }],
}
const client = {} as never
const file = new File(['x'], 'sach.pdf', { type: 'application/pdf' })

function renderDialog(props: { onBuild?: never; onClose?: () => void } = {}) {
  return render(<PdfImportDialog client={client} open onClose={props.onClose ?? (() => {})} {...props} />)
}
const choose = (user: ReturnType<typeof userEvent.setup>) => user.upload(screen.getByLabelText('Chọn file PDF giáo trình'), file)

beforeEach(() => {
  readPdf.mockReset().mockResolvedValue(book(Array.from({ length: 20 }, (_, i) => textPage(i + 1))))
  callCourseOutline.mockReset().mockResolvedValue(outline)
})

describe('PdfImportDialog', () => {
  it('reads the file and shows the proposed outline', async () => {
    const user = userEvent.setup()
    renderDialog()
    await choose(user)
    expect(await screen.findByLabelText('Tên chương 1')).toHaveValue('Chương một')
    expect(screen.getByLabelText('Từ trang, Bài hai')).toHaveValue(5)
    expect(screen.getByLabelText('Đến trang, Bài hai')).toHaveValue(8)
    expect(screen.getByText('Đã chọn 2 bài')).toBeInTheDocument()
    expect(screen.getByText(/Phụ lục · trang 5–17/)).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Nhập từ PDF — sach.pdf (20 trang)' })).toBeInTheDocument()
    expect(callCourseOutline).toHaveBeenCalledTimes(1)
    expect(callCourseOutline.mock.calls[0]![2]).toBe(20)
  })

  it('stops on a scanned PDF without calling AI', async () => {
    const user = userEvent.setup()
    readPdf.mockResolvedValue(book(Array.from({ length: 10 }, (_, i) => (i === 0 ? textPage(1) : []))))
    renderDialog()
    await choose(user)
    expect(await screen.findByText('PDF này không có lớp chữ (có thể là bản scan).')).toBeInTheDocument()
    expect(callCourseOutline).not.toHaveBeenCalled()
  })

  it('warns about image pages but goes on', async () => {
    const user = userEvent.setup()
    readPdf.mockResolvedValue(book(Array.from({ length: 10 }, (_, i) => (i < 7 ? textPage(i + 1) : []))))
    renderDialog()
    await choose(user)
    expect(await screen.findByText('3 trang không có chữ (có thể là trang ảnh). Các trang này sẽ bị bỏ qua.')).toBeInTheDocument()
    await screen.findByLabelText('Tên chương 1')
  })

  it('shows an unreadable-file message', async () => {
    const user = userEvent.setup()
    readPdf.mockRejectedValue(new Error('unreadable_pdf'))
    renderDialog()
    await choose(user)
    expect(await screen.findByText('Không mở được file PDF này.')).toBeInTheDocument()
  })

  it('shows the daily-limit message and retries only the AI call', async () => {
    const user = userEvent.setup()
    callCourseOutline.mockRejectedValueOnce(new AiFillError('daily_limit'))
    renderDialog()
    await choose(user)
    expect(await screen.findByText('Đã hết lượt AI hôm nay.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Tên chương 1')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByLabelText('Tên chương 1')).toBeInTheDocument()
    expect(callCourseOutline).toHaveBeenCalledTimes(2)
    expect(readPdf).toHaveBeenCalledTimes(1)
  })

  it('does not call AI after closing while reading', async () => {
    const user = userEvent.setup()
    let finish!: (b: PdfBook) => void
    readPdf.mockReturnValue(new Promise<PdfBook>((resolve) => (finish = resolve)))
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const view = render(<PdfImportDialog client={client} open onClose={() => {}} />)
    await choose(user)
    expect(await screen.findByRole('status')).toHaveTextContent('Đang đọc PDF…')
    view.rerender(<PdfImportDialog client={client} open={false} onClose={() => {}} />)
    finish(book([textPage(1)]))
    await new Promise((r) => setTimeout(r, 20))
    expect(callCourseOutline).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
  })

  it('edits the outline', async () => {
    const user = userEvent.setup()
    renderDialog()
    await choose(user)
    await user.click(await screen.findByRole('checkbox', { name: 'Bài một' }))
    expect(screen.getByText('Đã chọn 1 bài')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Gộp với bài trên' }))
    expect(screen.queryByLabelText('Từ trang, Bài hai')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Đến trang, Bài một')).toHaveValue(8)
  })

  it('commits a page number on blur, and reverts an empty field', async () => {
    const user = userEvent.setup()
    renderDialog()
    await choose(user)
    const to = await screen.findByLabelText('Đến trang, Bài hai')
    await user.clear(to)
    expect(to).toHaveValue(null)
    await user.type(to, '12')
    await user.tab()
    expect(screen.getByLabelText('Từ trang, Bài hai')).toHaveValue(5)
    expect(screen.getByLabelText('Đến trang, Bài hai')).toHaveValue(12)
    await user.clear(screen.getByLabelText('Đến trang, Bài hai'))
    await user.tab()
    expect(screen.getByLabelText('Đến trang, Bài hai')).toHaveValue(12)
  })

  it('shows the build button only with onBuild', async () => {
    const user = userEvent.setup()
    const onBuild = vi.fn()
    const view = renderDialog()
    await choose(user)
    await screen.findByLabelText('Tên chương 1')
    expect(screen.queryByRole('button', { name: /^Dựng/ })).not.toBeInTheDocument()
    view.unmount()

    render(<PdfImportDialog client={client} open onClose={() => {}} onBuild={onBuild} />)
    await choose(user)
    await screen.findByLabelText('Tên chương 1')
    const dialog = screen.getByRole('dialog')
    expect(primaryButtons(dialog).map((b) => b.textContent)).toEqual(['Dựng 2 bài đã chọn'])
    await user.click(within(dialog).getByRole('button', { name: 'Dựng 2 bài đã chọn' }))
    await waitFor(() => expect(onBuild).toHaveBeenCalledTimes(1))
    expect(onBuild.mock.calls[0]![0].fileName).toBe('sach.pdf')
    expect(onBuild.mock.calls[0]![1].chapters).toHaveLength(1)
  })
})
