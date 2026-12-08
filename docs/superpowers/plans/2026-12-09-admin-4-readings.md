# Admin — Kế hoạch 4: Bài đọc (soạn, duyệt, xuất bản, mục Bài đọc công khai) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Giáo viên soạn bài đọc song ngữ kiểu Du Chinese trong admin (dán văn bản → bản nháp tự động tách câu, tách từ, pinyin → chỉnh từng câu → xem trước bằng `ReadingView`), admin duyệt và xuất bản bằng quy trình chung; app người học có mục Bài đọc công khai liệt kê bài đã xuất bản; mục Bài đọc riêng tư (bảng `readings`, email chủ sở hữu hard-code) bị gỡ.

**Architecture:** Mô hình lưu trữ song ngữ `ReadingContent` (thuần TS, `src/features/content/reading.ts`) tách khỏi kiểu hiển thị `Reading` (chuỗi) mà `ReadingView` đang dùng — giống cặp `GrammarContent`/`GrammarNote` của kế hoạch 3; `toReading` chuyển bằng `pickLocalized(…, 'vi')`. App người học đọc bài từ `usePublishedContent()` (kế hoạch 2). Admin thêm bộ điều hợp `readingKind` vào `kinds.tsx`, một bộ tạo bản nháp thuần (`segmentSentence` + `annotateSentence`) và trình soạn. Không có thay đổi hàm SQL: `content_missing_vi` đã có hợp đồng cho `reading`; chỉ thêm migration xoá bảng `readings`.

**Tech Stack:** React 19, TypeScript strict, Vite 8, Tailwind v4, React Router 8, Vitest + Testing Library, pinyin-pro (đã có), Supabase.

**Spec:** `docs/superpowers/specs/2026-12-07-admin-design.md` (mục 5.1 "Mục Bài đọc riêng tư… bị gỡ bỏ", 5.2 kiểu `reading` và "Chỗ bắt buộc có `vi`", 5.3 "Bài đọc", 5.4 "Soạn bài đọc"). Kế hoạch trước: `docs/superpowers/plans/2026-12-08-admin-3-grammar.md` (mục cuối).

## Global Constraints

- Mọi quy tắc kế hoạch 1–3 vẫn áp dụng (TS strict, `npm run check` xanh mỗi task, không thêm dependency runtime, `src/` không import `admin/`, UI admin tiếng Việt, UI app người học tiếng Anh/Tây Ban Nha qua `src/i18n/en.ts` + `es.ts`, `updatedAt` luôn là chuỗi nguyên gốc khi gửi lại server, không gọi mạng tới Supabase thật trong test).
- Hợp đồng `vi` bắt buộc của `reading` (khớp `content_missing_vi`): `title.translation.vi` và `translation.vi` của **mọi** câu trong `paragraphs[*].sentences`. Kiểm tra TS chặt hơn được (`trim()`), không bao giờ lỏng hơn. Câu hỏi, người nói, nghĩa từng từ: chỉ cảnh báo.
- Slug bài đọc = id trong app: đường dẫn người học `/readings/<slug>`.
- Pinyin một từ: mỗi chữ Hán một âm tiết, `r` cho 儿 uốn lưỡi — cùng quy tắc `parseWord` hiện có (`src/features/readings/reading.ts`). Không bao giờ đoán: chữ đa âm mà engine không chắc → từ đó **không có** `pinyin` cho tới khi giáo viên chọn.
- Nghĩa gợi ý từ từ điển (CC-CEDICT) chỉ hiện làm `placeholder` trong trình soạn, **không** được lưu vào `meaning.en`.
- Bài đọc đã gỡ xuất bản: không còn trong danh sách nhưng vẫn mở được bằng link nếu còn trong cache (giống bộ từ).
- Nhập JSON cũ (`parseReadings`): chuỗi được coi là `en`, `vi` để trống (spec 5.2).

## Review Focus

1. **Văn bản dán có chữ không có trong từ điển (tên riêng 小明, chữ hiếm)**: bản nháp vẫn tách được, mỗi chữ Hán ngoài từ điển thành một từ riêng có pinyin của engine; dấu câu không có pinyin. Test ở Task 3.
2. **Chữ đa âm engine không chắc (长 trong 这个长。, engine đánh `uncertain` với `cháng`/`zhǎng`)**: từ đó không có pinyin, bị chặn gửi duyệt với lỗi nêu tên từ, trình soạn đưa nút chọn cách đọc. Test ở Task 3 và Task 6.
3. **Bấm "Tạo bản nháp" khi đã có đoạn đã chỉnh tay**: không mất công sức mà không hỏi — phải xác nhận "Thay" trước. Test ở Task 5.
4. **Người học mở `/readings/<slug>` khi nội dung chưa đồng bộ xong hoặc không có Supabase**: đang đồng bộ → "đang tải", đồng bộ xong mà không có → Not found; không có Supabase → danh sách trống, không lỗi. Test ở Task 2.
5. **Nhập JSON giáo trình cũ (`book: "HSK 标准教程…"`)**: nhập vào bản nháp được, kèm cảnh báo không xuất bản văn bản giáo trình có bản quyền; `vi` trống nên không gửi duyệt được cho tới khi dịch. Test ở Task 6.

---

### Task 1: Mô hình nội dung bài đọc song ngữ

**Files:**
- Create: `src/features/content/reading.ts`
- Modify: `src/features/readings/types.ts` (`book`, `unit` thành tuỳ chọn; thêm `tags?: string[]`; bỏ `ReadingSummary`; cập nhật chú thích đầu file — bài đọc giờ là nội dung đã xuất bản, không còn riêng tư)
- Test: `src/features/content/reading.test.ts`

**Interfaces:**
- Consumes: `LocalizedText`, `parseLocalizedText`, `pickLocalized` (`localized.ts`); `isRecord` (`src/lib/guards.ts`); `splitSyllables` (`src/lib/tones.ts`); kiểu `Reading`, `ReadingWord`, `ReadingSentence` (`src/features/readings/types.ts`).
- Produces trong `src/features/content/reading.ts`:
  - `interface ReadingContentWord { text: string; pinyin?: string; meaning?: LocalizedText }`
  - `interface ReadingContentSentence { words: ReadingContentWord[]; translation: LocalizedText }`
  - `interface ReadingContentParagraph { speaker?: ReadingContentSentence; sentences: ReadingContentSentence[] }`
  - `interface ReadingContent { title: ReadingContentSentence; level: number | null; tags: string[]; book?: string; unit?: string; position?: number; paragraphs: ReadingContentParagraph[]; questions: ReadingContentSentence[]; vocabulary: ReadingContentWord[] }`
  - `emptyReading(): ReadingContent` — `title = { words: [], translation: { vi: '' } }`, `level: null`, mảng rỗng.
  - `parseReadingContent(data: unknown): ReadingContent | null` — chỉ cấu trúc; `null` khi `title` không parse được hoặc `paragraphs` không phải mảng; câu/từ/đoạn sai dạng bị bỏ; `level` không phải số nguyên 1–6 → `null`; `tags` thiếu → `[]`. Không bao giờ `null` vì thiếu `vi`.
  - `wordPinyinProblem(word: ReadingContentWord): 'missing' | 'mismatch' | null` — `null` khi từ không có chữ Hán và không có pinyin; `'missing'` khi có chữ Hán mà không có pinyin; `'mismatch'` khi số âm tiết (tính cả `r`) khác số chữ Hán.
  - `validateReading(content: ReadingContent): { errors: string[]; warnings: string[] }` — lỗi (đúng chuỗi): `Thiếu tiêu đề tiếng Trung` (tiêu đề không có chữ Hán), `Thiếu bản dịch tiếng Việt của tiêu đề`, `Cần ít nhất một đoạn`, `Đoạn {p} câu {s} thiếu bản dịch tiếng Việt`, `"{text}" thiếu pinyin` / `"{text}" có {n} chữ Hán nhưng pinyin có {m} âm tiết` (mỗi từ, ở mọi câu kể cả từ mới, mỗi từ một lỗi), `Từ mới "{text}" thiếu pinyin`; `p`, `s` đếm từ 1. Cảnh báo: `{n} từ chưa có nghĩa tiếng Việt` (từ có pinyin trong tiêu đề, đoạn, từ mới), `{n} câu hỏi chưa có bản dịch tiếng Việt`, `{n} người nói chưa có bản dịch tiếng Việt`; mỗi cảnh báo chỉ khi `n > 0`.
  - `toReading(content: ReadingContent): Reading` — mọi `LocalizedText` → `pickLocalized(…, 'vi')`; `level: null` → bỏ trường; `questions`/`vocabulary` rỗng → bỏ trường; `meaning` rỗng → bỏ trường.
  - `fromLegacyReading(reading: Reading): ReadingContent` — chuỗi → `{ vi: '', en: chuỗi }`; giữ `book`, `unit`, `position`; `level ?? null`; `tags: []`.

- [ ] **Step 1: Viết test** `reading.test.ts`: parse bản đủ giữ nguyên; từ/câu sai dạng bị bỏ; `level: 9` → `null`; thiếu `vi` vẫn parse; `validateReading` cho từng lỗi/cảnh báo với dữ liệu tối thiểu (câu thứ hai của đoạn một thiếu `vi` → `Đoạn 1 câu 2 thiếu bản dịch tiếng Việt`); câu hỏi thiếu `vi` → chỉ cảnh báo; `快点儿` + `kuài diǎn r` hợp lệ, `快点儿` + `kuài diǎn` → lỗi mismatch; `toReading` lấy `en` khi `vi` rỗng; `fromLegacyReading(parseReadings(TEST_READING_JSON)[0])` cho `title.translation = { vi: '', en: 'I like "fast"' }` và `validateReading` báo thiếu `vi` tiêu đề.
- [ ] **Step 2:** `npx vitest run src/features/content/reading.test.ts` → FAIL.
- [ ] **Step 3:** Viết code; sửa kiểu `Reading` cho `book`/`unit` tuỳ chọn (sửa chỗ dùng cho đến khi `npx tsc -b` sạch — `ReadingPage` hiện hiển thị `reading.book`, xử lý ở Task 2; trong task này chỉ cần không vỡ kiểu, ví dụ `reading.book ?? ''`).
- [ ] **Step 4:** PASS; `npm run check` → xanh.
- [ ] **Step 5: Commit** `git commit -m "Add bilingual reading content"`

### Task 2: App người học — mục Bài đọc công khai, gỡ bài đọc riêng tư

**Files:**
- Create: `src/features/readings/usePublishedReadings.ts`, `supabase/migrations/20261209000001_drop_readings.sql`
- Modify: `src/pages/readings/ReadingsPage.tsx`, `src/pages/readings/ReadingPage.tsx`, `src/features/readings/reading.ts` (bỏ `isReadingsOwner`, `OWNER_EMAIL_SHA256`, `groupReadings`, `BookShelf`), `src/app/navigation.ts`, `src/app/layout/MainNavigation.tsx`, `src/pages/ProfilePage.tsx`, `src/i18n/en.ts`, `src/i18n/es.ts`, `docs/ACCOUNTS.md` (thay mục "Private readings"), `docs/ADMIN.md` (ghi chú migration xoá bảng)
- Delete: `src/features/readings/readingsStore.ts`, `src/features/readings/useReadings.ts`, `src/features/readings/components/ReadingsCard.tsx`
- Modify test: `src/features/readings/testReading.ts` (bỏ store giả; giữ `TEST_READING_JSON`; thêm `TEST_READING_CONTENT: ReadingContent` = `fromLegacyReading(...)` với mọi `vi` điền sẵn), `src/features/readings/reading.test.ts` (bỏ test `isReadingsOwner`, `groupReadings`)
- Test: `src/pages/readings/ReadingsPage.test.tsx` (viết lại), `src/features/readings/usePublishedReadings.test.ts`

**Interfaces:**
- Consumes: `usePublishedContent()` (`{ items, status }`); `parseReadingContent`, `toReading` (Task 1).
- Produces:
  - `interface PublishedReading { slug: string; reading: Reading; retired: boolean }`.
  - `listPublishedReadings(items: readonly PublishedContent[]): PublishedReading[]` (thuần, trong `usePublishedReadings.ts`) — mục `kind === 'reading'` parse được; giữ cả `retired`.
  - `usePublishedReadings(): { readings: PublishedReading[]; status: PublishedContentState['status'] }` (`useMemo`).
  - `sortReadings(readings: readonly PublishedReading[]): PublishedReading[]` — cấp HSK tăng dần, không có cấp ở cuối, cùng cấp theo tiêu đề (`sentenceText(reading.title)`, `Intl.Collator('zh')`).
- Hành vi:
  - `ReadingsPage` (`/readings`): liệt kê bài **không** `retired`, nhóm theo cấp (`HSK {level}` / `Other levels`), mỗi bài: tiêu đề chữ Hán + bản dịch tiêu đề + tag. Hàng nút lọc tag (`All` + mỗi tag có trong danh sách, `aria-pressed`), lọc ở client. Đang đồng bộ và chưa có bài → `Loading readings…`; xong mà không có bài → `No readings yet.`. Không còn khung nhập JSON.
  - `ReadingPage` (`/readings/:slug`): tìm theo slug (kể cả `retired`); không thấy và `status !== 'ready'` → `Loading readings…` (`role="status"`); không thấy và `ready` → `NotFoundPage`. Link quay lại `← Readings`. Không còn nút Delete.
  - Điều hướng: `READINGS_ITEM` nằm trong `NAVIGATION_ITEMS` trước `profile` (5 mục, luôn hiện); `MainNavigation` không còn gọi `useReadings`.
  - i18n (en, es): `readings.description` = `Short texts to read word by word, with pinyin, meanings and translations.` (es tương đương); thêm `readings.otherLevel` (`Other levels`), `readings.allTags` (`All`), `readings.back` (`Readings`), `readings.tagFilter` (`Filter by tag`); `readings.empty` = `No readings yet.`; xoá các khoá import/delete/profileCard/open không còn dùng.
  - Migration: `drop table if exists public.readings;` kèm chú thích: thay cho mục Bài đọc riêng tư (spec 5.1); không sửa migration `20261207000002` đã chạy.

- [ ] **Step 1: Viết test** `usePublishedReadings.test.ts`: `listPublishedReadings` bỏ mục khác loại và dữ liệu hỏng, giữ `retired`; `sortReadings` theo cấp rồi tiêu đề, không có cấp ở cuối.
- [ ] **Step 2: Viết test** `ReadingsPage.test.tsx` (theo khuôn test trang study của kế hoạch 2: `renderWithProviders` + `contentConfig` + `fetchFn` giả trả hai bài HSK 1 và HSK 3, một bài `retired`):
  - `/readings` liệt kê hai bài theo nhóm `HSK 1`, `HSK 3`, không có bài `retired`; bấm tag → chỉ còn bài có tag đó.
  - Mở bài → `ReadingView` hiện tiêu đề; bấm một từ → thấy bản dịch câu tiếng Việt và nghĩa tiếng Việt của từ; nút Learn thêm từ vào bộ `Book words · HSK {level}` như test cũ.
  - `/readings/<slug-retired>` vẫn mở được.
  - `/readings/khong-co` khi đồng bộ còn treo → `Loading readings…`; khi xong → trang Not found.
  - Không cấu hình Supabase → `/readings` hiện `No readings yet.`; thanh điều hướng có `Readings` cho người chưa đăng nhập.
- [ ] **Step 3:** `npx vitest run src/features/readings src/pages/readings` → FAIL.
- [ ] **Step 4:** Viết code, xoá file, cập nhật i18n và tài liệu.
- [ ] **Step 5:** PASS; `npm run check` → xanh; `grep -rn "isReadingsOwner\|readingsStore\|useReadings\b" src docs` → không còn kết quả.
- [ ] **Step 6: Commit** `git commit -m "Readings for everyone from published content; remove private readings"`

### Task 3: Bộ tạo bản nháp bài đọc và các thao tác sửa từ

**Files:**
- Create: `admin/src/content/reading/readingDraft.ts`, `admin/src/content/reading/readingEdits.ts`
- Test: `admin/src/content/reading/readingDraft.test.ts`, `admin/src/content/reading/readingEdits.test.ts`

**Interfaces:**
- Consumes: `segmentSentence`, `WordIndex` (`src/features/dictionary/segmentation.ts`); `SentenceToken` (`src/features/customSets/types.ts`); `ReadingContent*` (Task 1).
- Produces trong `readingDraft.ts`:
  - `type Annotate = (chinese: string) => SentenceToken[]` — trong app là `(c) => annotateSentence(c, getDatasetReadings)` (nạp động `pinyinEngine.ts`); test dùng chính hàm đó.
  - `splitText(text: string): { speaker?: string; sentences: string[] }[]` — mỗi dòng không trống là một đoạn; dòng khớp `/^([^\s：:。！？]{1,10})[：:]\s*(.+)$/u` → `speaker` + phần sau; câu tách sau chuỗi `[。！？!?；…]+` cùng dấu đóng ngoặc/ngoặc kép theo sau (`[”’」』）)]*`); phần dư cuối là một câu; bỏ khoảng trắng đầu/cuối, bỏ câu rỗng.
  - `draftSentence(chinese: string, index: WordIndex, annotate: Annotate): ReadingContentSentence` — `segmentSentence(chinese, index, readings)` với `readings` = pinyin từng chữ lấy từ `annotate` (chữ `uncertain` → `undefined`); mảnh không phải từ điển: mỗi chữ Hán thành một từ riêng, phần còn lại giữ nguyên không pinyin; `pinyin` của từ = các âm tiết nối bằng dấu cách, **bỏ trường** nếu có chữ nào không chắc; `translation: { vi: '' }`; không có `meaning`.
  - `draftReading(input: { title: string; body: string }, index: WordIndex, annotate: Annotate): Pick<ReadingContent, 'title' | 'paragraphs'>` — `speaker` thành một câu riêng qua `draftSentence`.
  - `pinyinChoices(text: string, annotate: Annotate): string[]` — các cách đọc đầy đủ khi **đúng một** chữ không chắc (mỗi `candidates` một chuỗi, các chữ khác lấy pinyin của engine); không có hoặc nhiều hơn một chữ không chắc → `[]`.
- Produces trong `readingEdits.ts` (mọi hàm trả bản mới, không sửa tham số):
  - `type SentenceKey = 'title' | \`p${number}-speaker\` | \`p${number}-${number}\` | \`q${number}\``
  - `getSentence(content: ReadingContent, key: SentenceKey): ReadingContentSentence | undefined`; `updateSentence(content, key, update: (s: ReadingContentSentence) => ReadingContentSentence): ReadingContent`.
  - `mergeWithNext(sentence, index: number): ReadingContentSentence` — nối `text`; `pinyin` nối bằng dấu cách các phần có pinyin (bỏ trường nếu phần nào có chữ Hán mà thiếu pinyin); bỏ `meaning`. Từ cuối câu → trả nguyên.
  - `splitWord(sentence, index: number): ReadingContentSentence` — tách thành từng ký tự; chữ Hán nhận lần lượt âm tiết của `pinyin` (`r` dính vào 儿); ký tự khác không pinyin; bỏ `meaning`. Từ một ký tự → trả nguyên.
  - `setWord(sentence, index: number, patch: Partial<ReadingContentWord>): ReadingContentSentence` — `pinyin: ''` → bỏ trường; `meaning` có `vi === ''` và không có `en` → bỏ trường.

- [ ] **Step 1: Viết test** `readingDraft.test.ts` (dùng `WordIndex` thật từ từ điển HSK đóng gói như `segmentation` test, và `annotateSentence` thật):
  - `splitText('小王：你好！你去哪儿？\n\n我去银行。')` → hai đoạn; đoạn 1 `speaker: '小王'`, câu `['你好！', '你去哪儿？']`; đoạn 2 `['我去银行。']`.
  - `splitText('他说：“走吧。”然后走了')` → `speaker: '他说'` (khớp mẫu người nói; giáo viên bỏ bằng nút `Bỏ người nói` ở Task 6), câu `['“走吧。”', '然后走了']` — dấu `”` đi theo câu trước nó.
  - `draftSentence('我去银行。')` → từ `我` `wǒ`, `去` `qù`, `银行` `yín háng`, `。` không pinyin.
  - Tên ngoài từ điển: câu chứa `赟` → `赟` là một từ riêng; dấu câu kề bên không dính vào nó.
  - Chữ không chắc: `draftSentence('这个长。')` → từ `长` không có `pinyin`; `pinyinChoices('长', annotate)` = `['cháng', 'zhǎng']`. Đối chứng: `行` đứng riêng được engine đọc chắc chắn `xíng`.
- [ ] **Step 2: Viết test** `readingEdits.test.ts`: `mergeWithNext` của `银`+`行` → `银行` `yín háng`; gộp với dấu câu giữ pinyin của phần chữ Hán; `splitWord` của `快点儿` `kuài diǎn r` → `快 kuài`, `点 diǎn`, `儿 r`; `setWord` với `pinyin: ''` bỏ trường; `updateSentence(content, 'p0-1', …)` chỉ đổi câu đó.
- [ ] **Step 3:** `npx vitest run admin/src/content/reading` → FAIL.
- [ ] **Step 4:** Viết code.
- [ ] **Step 5:** PASS; `npm run check` → xanh.
- [ ] **Step 6: Commit** `git commit -m "Admin: draft a reading from pasted text and edit its words"`

### Task 4: Admin nhận loại `reading` — duyệt, điều hướng, xem trước

**Files:**
- Create: `admin/src/content/reading/readingDiff.ts`, `admin/src/content/reading/ReadingPreview.tsx`
- Modify: `src/features/readings/components/ReadingView.tsx` (prop `preview`), `admin/src/content/kinds.tsx`, `admin/src/content/ContentEditorRoute.tsx`, `admin/src/content/contentApi.ts` (`contentTitle` cho `reading`), `admin/src/content/ContentListPage.tsx` (link `Tạo bài đọc mới`), `admin/src/text.ts`
- Test: `admin/src/content/reading/readingDiff.test.ts`, `admin/src/content/ContentEditorRoute.test.tsx`, `admin/src/content/ReviewPage.test.tsx`, `admin/src/content/contentApi.test.ts`, `src/features/readings/components/ReadingView.test.tsx` (mới, nếu chưa có test component)

**Interfaces:**
- Consumes: Task 1 (`ReadingContent`, `parseReadingContent`, `emptyReading`, `validateReading`, `toReading`).
- Produces:
  - `ReadingView({ reading, preview = false })` — `preview`: không có `LearnWordButton` và link `Open in the dictionary` (admin không có các provider/route đó); `WordDetails` đọc màu thanh điệu bằng `use(SettingsContext)?.settings.toneColors ?? true` thay cho `useSettings()`, để chạy được không cần `SettingsProvider`.
  - `diffReading(published: ReadingContent | null, draft: ReadingContent): string[]` — nhãn: `Tiêu đề`, `Bản dịch tiêu đề`, `Cấp HSK`, `Tag`, `Sách / bài`, `Thêm {n} câu`, `Bỏ {n} câu`, `Sửa {n} câu`, `Câu hỏi`, `Từ mới`; `null` → `['Bài đọc mới']`; giống nhau → `[]`. Câu so theo vị trí (đoạn, câu) cả chữ lẫn bản dịch; `Thêm`/`Bỏ` theo chênh lệch số câu; `Sách / bài` gộp `book`, `unit`, `position`.
  - `ReadingPreview({ slug, content })` = `<ReadingView reading={toReading(content)} preview />`; bài chưa có đoạn nào → `Chưa có nội dung để xem trước.`
  - `readingKind: ContentKindAdapter<ReadingContent>` (`itemIds` → `[]`, `validate` bỏ qua `hasItem`); `getKindAdapter('reading')` → `readingKind`.
  - `ContentEditorRoute`: `/content/new?kind=reading` → `NewReadingPage`; dòng `reading` → `ReadingEditorPage` (Task 5; trong task này là chỗ giữ tạm hiện `Trình soạn bài đọc`). Sửa luôn lỗi ghi nhận ở kế hoạch 3: `?kind=reading` không còn mở trình tạo bộ từ.
  - `contentTitle('reading', draft)` → chữ của tiêu đề (`words[*].text` nối lại) + ` · ` + `pickLocalized(title.translation, 'vi')` (bỏ phần sau nếu rỗng); hỏng → `(chưa có tiêu đề)`.

- [ ] **Step 1: Viết test** `readingDiff.test.ts` cho từng nhãn, `[]` khi giống, `['Bài đọc mới']` khi `null`.
- [ ] **Step 2: Viết test** `ReadingView.test.tsx`: `preview` → bấm từ thấy nghĩa, không có nút `+ Learn` và link `Open in the dictionary`, render được chỉ với các provider của admin (`AdminProviders`, không có `SettingsProvider`, `CustomSetsProvider`, `MyStudiesProvider`); không `preview` → như cũ.
- [ ] **Step 3: Viết test** thêm: `ContentEditorRoute` — dòng `reading` → `Trình soạn bài đọc`; `/content/new?kind=reading` → form tạo bài đọc (không phải form bộ từ). `ReviewPage` — dòng `reading` hiện xem trước (tiêu đề chữ Hán) và thay đổi `Sửa 1 câu`; `Xuất bản` khoá khi câu thiếu `vi`. `contentTitle` cho bài đọc và bài hỏng. Danh sách có link `Tạo bài đọc mới` → `/content/new?kind=reading`.
- [ ] **Step 4:** `npx vitest run admin/src/content src/features/readings` → FAIL.
- [ ] **Step 5:** Viết code.
- [ ] **Step 6:** PASS; `npm run check` → xanh.
- [ ] **Step 7: Commit** `git commit -m "Admin: review and route readings"`

### Task 5: Trình soạn bài đọc — khung, thông tin chung, bản nháp tự động, lưu

**Files:**
- Create: `admin/src/content/reading/ReadingEditorPage.tsx` (`NewReadingPage`, `ReadingEditorPage`), `admin/src/content/reading/ReadingGeneralFields.tsx`, `admin/src/content/reading/ReadingTextInput.tsx`
- Modify: `admin/src/content/ContentEditorRoute.tsx` (thay chỗ giữ tạm), `admin/src/text.ts`
- Test: `admin/src/content/reading/ReadingEditorPage.test.tsx`

**Interfaces:**
- Consumes: Task 1; Task 3 (`draftReading`, `Annotate`); Task 4 (`ReadingPreview`); `getContent`, `createContent`, `saveContent`, `submitContent`, `SourceFields`, `StatusBadge`, `ValidationList`, `toFailure` (đã có); `useDictionaryStore().wordIndex`.
- Hành vi (theo khuôn `GrammarEditorPage`: tạo mới bằng slug với `p_kind: 'reading'`, lưu nháp, gửi duyệt, xung đột → `Tải lại` (đặt trạng thái đang tải trước), ghi chú người duyệt, link `Duyệt` chỉ cho admin, nháp hỏng → `Bản nháp không đọc được…` không mở thành trống):
  - `ReadingGeneralFields`: `Bản dịch tiêu đề (tiếng Việt)`, `Bản dịch tiêu đề (tiếng Anh)`, `Cấp HSK` (select: `Không có`, `HSK 1`…`HSK 6`), `Tag (cách nhau bằng dấu phẩy)` (bỏ trống, trim, bỏ trùng, chữ thường), `Sách (tuỳ chọn)`, `Bài (tuỳ chọn)`, `Số thứ tự (tuỳ chọn)`.
  - `ReadingTextInput`: ô `Tiêu đề tiếng Trung`, textarea `Văn bản tiếng Trung` (gợi ý: `Mỗi dòng là một đoạn. "Tên: lời thoại" là một câu hội thoại.`), nút `Tạo bản nháp`. Nạp engine bằng `import('../../../../src/features/customSets/pinyinEngine.ts')` khi bấm (trạng thái `Đang tạo bản nháp…`). Khi bài **đã có đoạn**: bấm lần đầu chỉ hiện `Thay toàn bộ {n} đoạn hiện có?` với `Thay` / `Huỷ`; chỉ `Thay` mới ghi đè `title` và `paragraphs` (giữ nguyên câu hỏi, từ mới, thông tin chung).
  - Khung phải: `ReadingPreview` + `ValidationList` của `validateReading`.
  - `Gửi duyệt` khoá khi còn lỗi, chưa tích xác nhận nguồn, hoặc nguồn trống.

- [ ] **Step 1: Viết test** (fake client; `renderAdmin` với `loadChunk` rỗng — từ điển HSK đóng gói đủ cho các câu test):
  - Tạo mới slug `ni-qu-nar` → `create_content` với `p_kind: 'reading'`, chuyển tới `/content/<id>`.
  - Nhập tiêu đề `去银行` và văn bản `小王：你去哪儿？\n我去银行。`, bấm `Tạo bản nháp` → xem trước hiện `银行`; lưu → `p_draft.paragraphs[0].speaker.words[0].text === '小王'`, `p_draft.paragraphs[1].sentences[0].words` có `{ text: '银行', pinyin: 'yín háng' }`; `p_expected_updated_at` đúng chuỗi.
  - Có đoạn rồi bấm `Tạo bản nháp` lần nữa → thấy `Thay toàn bộ 2 đoạn hiện có?`; `Huỷ` → không đổi; `Thay` → đổi.
  - Thiếu bản dịch `vi` → `Đoạn 1 câu 1 thiếu bản dịch tiếng Việt`, `Gửi duyệt` khoá.
  - Chọn `HSK 2`, tag `Du lịch, du lịch , ` → lưu `level: 2`, `tags: ['du lịch']`.
  - `PT409` → thông báo xung đột + `Tải lại` hiện `Đang tải…` rồi dữ liệu server.
- [ ] **Step 2:** `npx vitest run admin/src/content/reading` → FAIL.
- [ ] **Step 3:** Viết code.
- [ ] **Step 4:** PASS; `npm run check` → xanh.
- [ ] **Step 5: Commit** `git commit -m "Admin: reading editor with automatic draft"`

### Task 6: Trình soạn bài đọc — bảng câu, từ mới, câu hỏi, nhập JSON, tài liệu

**Files:**
- Create: `admin/src/content/reading/SentenceEditor.tsx`, `admin/src/content/reading/ReadingVocabulary.tsx`, `admin/src/content/reading/ReadingQuestions.tsx`, `admin/src/content/reading/ReadingImport.tsx`
- Modify: `admin/src/content/reading/ReadingEditorPage.tsx`, `admin/src/text.ts`, `docs/ADMIN.md` (mục "Writing content": bài đọc), `docs/ARCHITECTURE.md` (`admin/src/content/reading/`, mục bài đọc của app người học)
- Test: `admin/src/content/reading/ReadingEditorPage.test.tsx` (thêm ca)

**Interfaces:**
- Consumes: Task 3 (`readingEdits`, `pinyinChoices`, `draftSentence`); Task 1 (`wordPinyinProblem`, `fromLegacyReading`); `parseReadings` (`src/features/readings/reading.ts`); `findWordEntry`, `getMeanings` (gợi ý nghĩa).
- Hành vi:
  - `SentenceEditor({ label, sentence, onChange, onAddToVocabulary? })` — dùng cho tiêu đề (`Tiêu đề`), người nói (`Đoạn {p} — người nói`, có nút `Bỏ người nói`: các từ của người nói cùng một từ `：` không pinyin được chèn vào đầu câu đầu tiên của đoạn, rồi bỏ `speaker`), mỗi câu (`Đoạn {p} câu {s}`), mỗi câu hỏi (`Câu hỏi {q}`). Hiện các từ dạng nút; chọn một từ → khung sửa: `Pinyin`, `Nghĩa (tiếng Việt)`, `Nghĩa (tiếng Anh)` (placeholder = nghĩa đầu tiên từ từ điển nếu có), nút `Gộp với từ sau`, `Tách thành từng chữ`, `Thêm vào từ mới`. Từ có `wordPinyinProblem !== null` được đánh dấu (`aria-invalid`) và, nếu `pinyinChoices` không rỗng, có nút cho từng cách đọc (`Chọn {pinyin}`). Dưới câu: `Bản dịch (tiếng Việt)`, `Bản dịch (tiếng Anh)`. Mỗi đoạn có `Thêm câu` (ô nhập chữ Hán → `draftSentence`) và mỗi câu có `Bỏ câu`.
  - `ReadingVocabulary`: danh sách từ mới với `Pinyin`, `Nghĩa (tiếng Việt)`, `Nghĩa (tiếng Anh)`, `Bỏ`; từ đã có (cùng `text` + `pinyin`) thì `Thêm vào từ mới` hiện `Đã có trong từ mới`.
  - `ReadingQuestions`: textarea `Câu hỏi (mỗi dòng một câu)` + `Tạo câu hỏi` (thay danh sách câu hỏi bằng `draftSentence` từng dòng, xác nhận như Task 5 nếu đã có), rồi `SentenceEditor` cho từng câu hỏi.
  - `ReadingImport`: khung gập `Nhập từ JSON (định dạng cũ)` — textarea + chọn file; `parseReadings` lỗi → hiện thông báo lỗi nguyên văn; nhiều hơn một bài → `Chỉ nhập một bài mỗi lần.`; thành công → xác nhận `Thay toàn bộ nội dung bài đọc bằng bản nhập?` rồi thay draft bằng `fromLegacyReading`; luôn hiện ghi chú `Văn bản từ giáo trình có bản quyền chỉ để làm bản nháp riêng, không gửi duyệt để xuất bản.`

- [ ] **Step 1: Viết test** (thêm vào `ReadingEditorPage.test.tsx`):
  - `Tách thành từng chữ` trên `银行` → hai từ `银` `yín`, `行` `háng`; `Gộp với từ sau` trên `银` → lại một từ `银行` `yín háng`.
  - Văn bản `这个长。` → từ `长` không pinyin → lỗi `"长" thiếu pinyin`, nút `Chọn cháng` / `Chọn zhǎng`; bấm `Chọn zhǎng` → lỗi mất, lưu có `pinyin: 'zhǎng'`.
  - `Bỏ người nói` ở đoạn `小王：你去哪儿？` → không còn `speaker`, câu đầu bắt đầu bằng `小王`, `：`.
  - Nhập nghĩa `vi` cho `银行` → cảnh báo `{n} từ chưa có nghĩa tiếng Việt` giảm 1; placeholder ô nghĩa tiếng Anh là nghĩa từ điển, nhưng lưu không có `meaning.en`.
  - `Thêm vào từ mới` → từ xuất hiện trong danh sách từ mới; bấm lại → `Đã có trong từ mới`.
  - `Tạo câu hỏi` với hai dòng → hai câu hỏi; câu hỏi thiếu `vi` chỉ là cảnh báo.
  - Nhập `TEST_READING_JSON` → sau `Thay`, xem trước hiện tiêu đề `我喜欢“快”`, ô `Bản dịch tiêu đề (tiếng Anh)` = `I like "fast"`, lỗi `Thiếu bản dịch tiếng Việt của tiêu đề`; thấy ghi chú bản quyền. JSON hỏng → thông báo `This is not valid JSON.`
- [ ] **Step 2:** `npx vitest run admin/src/content/reading` → FAIL.
- [ ] **Step 3:** Viết code + tài liệu.
- [ ] **Step 4:** PASS; `npm run check` → xanh; `npm run build:admin` → thành công.
- [ ] **Step 5:** Chạy thử local: `npm run db:reset`, tạo admin, `npm run dev:admin` — tạo một bài đọc ngắn, gửi duyệt, xuất bản; `npm run dev` (app người học, cùng Supabase local) → bài xuất hiện ở `/readings`, mở và bấm từ được. `npm run db:reset` lần nữa sau khi xong.
- [ ] **Step 6: Commit** `git commit -m "Admin: edit reading sentences, new words, questions and import"`

---

## Ghi chú phạm vi

- Nghĩa/bản dịch theo "Ngôn ngữ giải nghĩa" của người học là kế hoạch 5; trong kế hoạch này app người học luôn `pickLocalized(…, 'vi')` (thiếu → `en`). Nút Learn lưu nghĩa hiển thị đó.
- Không làm: nút "AI điền giúp" (giai đoạn 2, chừa chỗ: khung sửa từ và bản dịch câu là nơi gắn sau), kéo thả thứ tự câu, sắp lại đoạn, lọc bài đọc theo người tạo trong app người học, trang SEO tĩnh cho bài đọc.
- Bài đọc không có bản đóng gói và không cần seed.
- Migration xoá bảng `readings` không lấy lại được dữ liệu: nếu project Supabase đang dùng còn bài đọc cũ cần giữ, xuất ra JSON trước khi `supabase db push` (ghi trong `docs/ADMIN.md`).
- Các mục còn lại từ kế hoạch 2–3 chưa làm (ghi ở cuối kế hoạch 3) vẫn chuyển tiếp, trừ `?kind=reading` được sửa ở Task 4.

---

## Kết quả và việc chuyển sang kế hoạch sau

Đã làm xong 6 task + một lượt sửa sau review toàn nhánh (tạo lại bản nháp khi ô văn bản trống chỉ đổi tiêu đề, không xoá đoạn; lỗi `Đoạn {p} chưa có câu nào` và bỏ câu cuối thì bỏ luôn đoạn; nút chọn cách đọc chỉ hiện cho từ đang chọn; cấp HSK khi nhập JSON cũ theo quy tắc 1–6; báo lỗi khi không tải được bộ tạo pinyin hoặc không đọc được tệp; bộ lọc tag của người học tự về `All` khi tag không còn).

Quyết định đáng chú ý: chữ 儿 đứng riêng sau một chữ Hán (không nằm trong từ có trong từ điển) để trống pinyin, giáo viên chọn `r` hoặc `ér`; nghĩa từ điển chỉ là gợi ý mờ, không lưu; mục Bài đọc luôn có trên thanh điều hướng.

Chưa làm, kế hoạch sau cần biết:
- Chưa chạy thử đầu-cuối trên Supabase local (Task 6 bước 5): tạo, gửi duyệt, xuất bản một bài đọc rồi mở ở `/readings`.
- Trình soạn: chưa sửa được chữ của một câu tại chỗ (phải `Bỏ câu` rồi `Thêm câu`, câu mới nằm cuối đoạn); chưa sắp lại thứ tự câu/đoạn; từ đang chọn trong một câu theo chỉ số nên có thể nhảy sang từ khác sau khi gộp/bỏ câu; đoạn nhập vào có `sentences: []` chỉ sửa được bằng cách thêm câu.
- `splitWord` chia âm tiết theo thứ tự cả khi số âm tiết không khớp số chữ Hán.
- Thiếu test: lỗi tải bộ tạo pinyin, bộ lọc tag khi tag biến mất sau đồng bộ, đường lỗi nhập JSON qua tệp, `Số thứ tự`, nút `Gửi duyệt` khoá khi chưa xác nhận nguồn.
- Màn Duyệt: nhánh "chưa hỗ trợ loại nội dung" giờ không còn chạy được; nên hiện `book`/`unit` để admin nhận ra bản nháp lấy từ giáo trình.
- Các mục còn lại của kế hoạch 2–3 vẫn chuyển tiếp.
