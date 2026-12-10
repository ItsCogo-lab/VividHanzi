// shortcut: chưa có test tự động; kiểm bằng PDF mẫu ở Task 5, thêm test node khi đổi cách tách chữ
import { linesFromItems, type PdfBook, type TextItem } from './pdfPages.ts'

type Dest = unknown[] | string | null
type OutlineNode = { title: string; dest: Dest }

export async function readPdf(file: File): Promise<PdfBook> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  let task: ReturnType<typeof pdfjs.getDocument> | undefined
  try {
    task = pdfjs.getDocument({ data: await file.arrayBuffer() })
    const pdf = await task.promise
    const pages: string[][] = []
    for (let n = 1; n <= pdf.numPages; n++) {
      const { items } = await (await pdf.getPage(n)).getTextContent()
      const texts: TextItem[] = []
      for (const it of items) {
        if ('str' in it) texts.push({ str: it.str, x: it.transform[4], y: it.transform[5], hasEOL: it.hasEOL })
      }
      pages.push(linesFromItems(texts))
    }
    const info = ((await pdf.getMetadata()).info ?? {}) as { Title?: string; Author?: string }
    const bookmarks: PdfBook['bookmarks'] = []
    for (const node of ((await pdf.getOutline()) ?? []) as OutlineNode[]) {
      try {
        const dest = typeof node.dest === 'string' ? await pdf.getDestination(node.dest) : node.dest
        bookmarks.push({ title: node.title, page: (await pdf.getPageIndex(dest![0] as never)) + 1 })
      } catch {
        // skip a bookmark that does not resolve
      }
    }
    return { fileName: file.name, title: info.Title ?? '', author: info.Author ?? '', pages, bookmarks }
  } catch (e) {
    throw new Error('unreadable_pdf', { cause: e })
  } finally {
    await task?.destroy()
  }
}
