# Admin — Kế hoạch 5: Ngôn ngữ giải nghĩa và nghĩa tiếng Việt trong bài tập Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người học chọn "Ngôn ngữ giải nghĩa" (Tiếng Việt / English); flashcard, trắc nghiệm, ghép nghĩa, viết chữ, tổng kết phiên và danh sách từ của một bộ hiện nghĩa theo ngôn ngữ đó — lấy từ nghĩa giáo viên soạn trong bộ chủ đề đã xuất bản và ghi chú nghĩa của bộ tự tạo, thiếu thì dùng nghĩa CC-CEDICT; tên bộ, ghi chú ngữ pháp và bài đọc cũng theo cài đặt này.

**Architecture:** Một module thuần `src/features/meanings/` với `buildMeaningIndex` (từ danh sách `StudySet` theo thứ tự hiển thị, mang theo nghĩa của bộ) và `resolveMeaning(item, context, index)` trả `{ text, source }`. Phiên học tạo một `MeaningResolver` (đã gắn ngữ cảnh: bộ đang học hay phiên trộn) và truyền vào việc tạo bài tập (để chọn nhiễu cùng ngôn ngữ) và qua React context xuống các component hiển thị. Nội dung `LocalizedText` (tên bộ, ngữ pháp, bài đọc) đổi từ `pickLocalized(…, 'vi')` sang ngôn ngữ trong cài đặt. Không thay đổi database hay admin.

**Tech Stack:** React 19, TypeScript strict, Vite 8, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-07-admin-design.md` (mục 5.3 "Ngôn ngữ nghĩa", "Nghĩa tiếng Việt trong bài tập"; mục 2 mục tiêu "Người học thấy nghĩa tiếng Việt cả trong flashcard và bài trắc nghiệm"). Kế hoạch trước: `docs/superpowers/plans/2026-12-09-admin-4-readings.md` (mục cuối).

## Global Constraints

- Mọi quy tắc kế hoạch 1–4 vẫn áp dụng (TS strict + `noUncheckedIndexedAccess`, `npm run check` xanh mỗi task, không thêm dependency runtime, `src/` không import `admin/`, chuỗi giao diện người học qua `src/i18n/en.ts` + `es.ts` — `i18n.test.ts` kiểm hai bên đủ khoá).
- Cài đặt `meaningLanguage: 'vi' | 'en'`; mặc định `'vi'` khi ngôn ngữ trình duyệt bắt đầu bằng `vi` (`navigator.languages`, rồi `navigator.language`), ngược lại `'en'`. Giá trị đã lưu luôn thắng.
- Hiển thị ngôn ngữ đã chọn, thiếu thì ngôn ngữ còn lại (`pickLocalized`), thiếu cả hai thì nghĩa từ điển. Từ điển CC-CEDICT vẫn tiếng Anh; trang từ điển, tìm kiếm, Today's Word và xuất dữ liệu không đổi.
- Thứ tự `resolveMeaning` (spec 5.3): (1) phiên của một bộ → nghĩa của bộ đó; (2) phiên trộn/ôn chung, hoặc bộ không có nghĩa cho mục đó → nghĩa đầu tiên tìm thấy theo thứ tự cố định: bộ chủ đề (không `retired`) theo thứ tự tab Topics, rồi bộ tự tạo theo thứ tự hiển thị; (3) không có → nghĩa CC-CEDICT. Nghĩa của bộ chủ đề lấy theo ngôn ngữ đã chọn (thiếu → ngôn ngữ còn lại); ghi chú nghĩa của bộ tự tạo là chữ của người dùng, không gắn ngôn ngữ, dùng cho cả hai ngôn ngữ.
- Trắc nghiệm và ghép nghĩa không bao giờ trộn nguồn: đáp án và mọi phương án nhiễu cùng `source` (`'set'` hoặc `'dictionary'`). Không đủ nhiễu có nghĩa `'set'` thì cả câu dùng nghĩa từ điển. Lọc trùng/đồng nghĩa hiện có (`sharesMeaning`) vẫn chạy trên nghĩa từ điển; thêm: không có hai phương án hiển thị cùng một chữ (so sánh sau `trim()` + chữ thường).
- Tiến độ theo `StudyItemId`, không theo nghĩa: đổi ngôn ngữ hay đổi bộ không động tới SRS.
- Khi không có Supabase / mất mạng / không có bộ nào có nghĩa: mọi thứ hiện như hôm nay (nghĩa từ điển).

## Review Focus

1. **Một từ nằm trong hai bộ chủ đề có nghĩa tiếng Việt khác nhau**: học bộ nào thấy nghĩa bộ đó; phiên trộn thấy nghĩa của bộ đứng trước trong tab Topics. Test ở Task 3 và Task 5.
2. **Bộ chủ đề chỉ có nghĩa tiếng Việt cho vài từ**: câu trắc nghiệm nghĩa không bao giờ có một đáp án tiếng Việt giữa ba đáp án tiếng Anh. Test ở Task 4.
3. **Người dùng đổi ngôn ngữ giữa chừng**: phiên đang làm không đổi lẫn lộn — phiên mới dùng ngôn ngữ mới (resolver được tạo khi bắt đầu phiên). Test ở Task 5.
4. **Trình duyệt tiếng Việt, người dùng chưa từng lưu cài đặt**: mặc định Tiếng Việt; đã lưu `en` thì giữ `en`. Test ở Task 1.
5. **Bộ đã gỡ xuất bản**: không góp nghĩa cho phiên trộn, nhưng học chính bộ đó (mở từ My Studies) vẫn thấy nghĩa của nó. Test ở Task 3.

---

### Task 1: Cài đặt "Ngôn ngữ giải nghĩa"

**Files:**
- Modify: `src/features/settings/settings.ts`, `src/pages/SettingsPage.tsx`, `src/i18n/en.ts`, `src/i18n/es.ts`
- Test: `src/features/settings/settings.test.ts`, `src/pages/SettingsPage.test.tsx`

**Interfaces:**
- Produces (`settings.ts`):
  - `type MeaningLanguage = ContentLanguage` (từ `src/features/content/types.ts`); `Settings.meaningLanguage: MeaningLanguage`.
  - `defaultMeaningLanguage(languages: readonly string[]): MeaningLanguage` — `'vi'` nếu phần tử đầu tiên (chữ thường) bắt đầu bằng `vi`, ngược lại `'en'`.
  - `DEFAULT_SETTINGS.meaningLanguage = 'en'` (giá trị tĩnh cho test); `loadSettings(storage, languages = browserLanguages())` dùng `defaultMeaningLanguage(languages)` khi giá trị lưu thiếu hoặc không hợp lệ. `browserLanguages()` đọc `navigator.languages` (rỗng → `[navigator.language]`, không có `navigator` → `[]`).
- UI: mục trong `SettingsPage` (cạnh các lựa chọn hiển thị), dạng radio như "Theme": nhãn `Meaning language` / `Idioma de los significados`; lựa chọn `Tiếng Việt` và `English` (giữ nguyên tên ngôn ngữ ở cả hai locale); mô tả `Used for flashcards, quizzes and word lists. The dictionary stays in English.` (es tương đương).

- [ ] **Step 1: Viết test** `settings.test.ts`: `defaultMeaningLanguage(['vi-VN','en'])` → `'vi'`; `['en-US','vi']` → `'en'`; `[]` → `'en'`; `loadSettings` không có giá trị lưu với `['vi']` → `'vi'`; đã lưu `'en'` với `['vi']` → `'en'`; giá trị lưu `'fr'` → theo trình duyệt.
- [ ] **Step 2: Viết test** `SettingsPage.test.tsx`: chọn `Tiếng Việt` → `useSettings().settings.meaningLanguage === 'vi'` và được lưu.
- [ ] **Step 3:** `npx vitest run src/features/settings src/pages/SettingsPage.test.tsx` → FAIL.
- [ ] **Step 4:** Viết code.
- [ ] **Step 5:** PASS; `npm run check` → xanh.
- [ ] **Step 6: Commit** `git commit -m "Add the meaning language setting"`

### Task 2: Nội dung song ngữ theo cài đặt (tên bộ, ngữ pháp, bài đọc) và nghĩa của bộ trong `StudySet`

**Files:**
- Modify: `src/features/studySets/types.ts`, `src/features/content/topicSet.ts`, `src/features/studySets/mergeTopicSets.ts`, `src/features/studySets/useStudySets.ts`, `src/features/customSets/customSets.ts` (`toStudySet`), `src/features/content/grammar.ts`, `src/features/grammar/useGrammarNotes.ts`, `src/features/content/reading.ts`, `src/features/readings/usePublishedReadings.ts`
- Test: `src/features/content/topicSet.test.ts`, `src/features/studySets/mergeTopicSets.test.ts`, `src/features/content/grammar.test.ts`, `src/features/content/reading.test.ts`, `src/pages/readings/ReadingsPage.test.tsx` (thêm ca)

**Interfaces:**
- Consumes: `Settings.meaningLanguage` (Task 1); `pickLocalized`.
- Produces:
  - `StudySet.meanings?: Partial<Record<StudyItemId, SetMeaning>>` với `type SetMeaning = { kind: 'localized'; text: LocalizedText } | { kind: 'note'; text: string }` (đặt trong `src/features/studySets/types.ts`).
  - `toTopicStudySet(slug, content, options: { retired: boolean; language: ContentLanguage })` — tên/mô tả theo `language`; `meanings` chép mọi mục của `content.meanings` thành `{ kind: 'localized', text }`.
  - `publishedTopicSets(items, language)` và `useStudySets()` đọc `meaningLanguage` từ `useSettings()`.
  - `toStudySet(custom)` (bộ tự tạo): `meanings` = mỗi ghi chú không rỗng thành `{ kind: 'note', text }`.
  - `toGrammarNote(slug, content, language: ContentLanguage)`; `useGrammarNotes()` dùng cài đặt.
  - `toReading(content, language: ContentLanguage)`; `usePublishedReadings()` dùng cài đặt (nút Learn vì vậy lưu nghĩa theo ngôn ngữ đang chọn).
  - Mọi lời gọi cũ cập nhật cho chữ ký mới (`language` là tham số bắt buộc, không mặc định ngầm).

- [ ] **Step 1: Viết test**: `toTopicStudySet(…, { retired: false, language: 'en' })` dùng `name.en`, thiếu `en` → `vi`; `meanings` được chép; `toStudySet` mang ghi chú; `toGrammarNote(…, 'en')` và `toReading(…, 'en')` lấy `en`, thiếu thì `vi`; `ReadingsPage` với cài đặt `en` hiện bản dịch tiêu đề tiếng Anh.
- [ ] **Step 2:** `npx vitest run src/features/content src/features/studySets src/pages/readings` → FAIL.
- [ ] **Step 3:** Viết code.
- [ ] **Step 4:** PASS; `npm run check` → xanh.
- [ ] **Step 5: Commit** `git commit -m "Show bilingual content in the chosen meaning language"`

### Task 3: `resolveMeaning` — quy tắc chọn nghĩa

**Files:**
- Create: `src/features/meanings/resolveMeaning.ts`
- Test: `src/features/meanings/resolveMeaning.test.ts`

**Interfaces:**
- Consumes: `StudySet` + `SetMeaning` (Task 2); `getMeanings` (`src/features/dictionary/dictionary.ts`); `getStudyItemId`.
- Produces:
  - `interface ResolvedMeaning { text: string; source: 'set' | 'dictionary' }`.
  - `interface MeaningIndex { sets: ReadonlyMap<string, StudySet>; order: readonly StudySet[] }`; `buildMeaningIndex(studySets: readonly StudySet[]): MeaningIndex` — `order` = bộ `type === 'topic'` không `retired` theo thứ tự đầu vào, rồi bộ `type === 'custom'` theo thứ tự đầu vào; `sets` chứa mọi bộ (kể cả `retired`, để học chính bộ đó).
  - `type MeaningContext = { language: ContentLanguage; setId: string | null }`.
  - `resolveMeaning(item: StudyItem, context: MeaningContext, index: MeaningIndex): ResolvedMeaning` — bước (1)–(3) của Global Constraints; text của `SetMeaning` rỗng sau `trim()` coi như không có; bước (3) trả `getMeanings(item.entry.meanings).join('; ')` với `source: 'dictionary'`.
  - `type MeaningResolver = (item: StudyItem) => ResolvedMeaning`; `createMeaningResolver(context, index): MeaningResolver` (ghi nhớ theo `StudyItemId` trong một resolver).

- [ ] **Step 1: Viết test** (dữ liệu tự dựng, không cần provider): bộ A (topic) và B (topic) cùng có `word:苹果` với nghĩa vi khác nhau → `setId: 'topic-b'` trả nghĩa B; `setId: null` trả nghĩa A (A đứng trước); bộ A `retired` → phiên trộn bỏ qua A, `setId: 'topic-a'` vẫn trả nghĩa A; `language: 'en'` và A chỉ có `vi` → trả `vi` (pickLocalized); bộ tự tạo có ghi chú → dùng cho cả hai ngôn ngữ, đứng sau mọi bộ chủ đề; bộ đang học không có nghĩa cho mục → rơi về bước (2); không ai có → `source: 'dictionary'` với nghĩa CC-CEDICT; HSK set (`type: 'hsk'`) không bao giờ góp nghĩa.
- [ ] **Step 2:** `npx vitest run src/features/meanings` → FAIL.
- [ ] **Step 3:** Viết code.
- [ ] **Step 4:** PASS; `npm run check` → xanh.
- [ ] **Step 5: Commit** `git commit -m "Resolve the meaning shown for an item"`

### Task 4: Bài trắc nghiệm và ghép nghĩa dùng nghĩa đã chọn, không trộn ngôn ngữ

**Files:**
- Modify: `src/features/practice/types.ts`, `src/features/practice/exerciseDefinitions.ts`, `src/features/practice/choiceExercises.ts`, `src/features/practice/matchExercises.ts`, `src/features/practice/session.ts`
- Test: `src/features/practice/choiceExercises.test.ts`, `src/features/practice/matchExercises.test.ts`, `src/features/practice/session.test.ts`

**Interfaces:**
- Consumes: `MeaningResolver`, `ResolvedMeaning` (Task 3).
- Produces:
  - `ChoiceExercise.meaningSource: 'set' | 'dictionary'` và `MatchExercise.meaningSource` (cùng nghĩa) — chỉ có ý nghĩa với `meaning-choice`, `hanzi-choice`, `match-meaning`; các loại khác luôn `'dictionary'`.
  - `ExerciseDefinition.build(item, pool, random, meanings: MeaningResolver)` (tham số mới bắt buộc; `flashcardDefinition`, pinyin/tone bỏ qua).
  - Quy tắc `meaning-choice` / `match-meaning`: nếu `meanings(item).source === 'set'`, chọn nhiễu trong `pool` chỉ từ các mục có `source === 'set'` (vẫn áp `isUsable`/`sharesMeaning` như cũ, thêm: chữ hiển thị khác nhau sau `trim().toLowerCase()`); đủ số nhiễu → `meaningSource: 'set'`; không đủ → chọn lại như hôm nay, `meaningSource: 'dictionary'`. `hanzi-choice` (hiện nghĩa, chọn chữ): `meaningSource = meanings(item).source`, nhiễu như hôm nay.
  - `CreateSessionOptions.meanings: MeaningResolver` — `createSessionExercises` truyền xuống `build`; test hiện có dùng một resolver luôn trả nghĩa từ điển (`dictionaryMeanings` xuất từ `src/features/meanings/resolveMeaning.ts`: `(item) => ({ text: …, source: 'dictionary' })`).

- [ ] **Step 1: Viết test** `choiceExercises.test.ts`: resolver trả `set` cho 5 mục → `meaning-choice` có `meaningSource: 'set'` và mọi phương án là mục `set`; chỉ 2 mục `set` (cần 3 nhiễu) → `meaningSource: 'dictionary'`; hai mục `set` cùng chữ hiển thị không cùng xuất hiện; với `dictionaryMeanings` kết quả giống hệt hôm nay (cùng `random` → cùng phương án). `matchExercises.test.ts` tương tự. `session.test.ts`: `meanings` được truyền tới `build`.
- [ ] **Step 2:** `npx vitest run src/features/practice` → FAIL.
- [ ] **Step 3:** Viết code; cập nhật mọi lời gọi `createSessionExercises`/`build` (tạm truyền `dictionaryMeanings` ở các trang; Task 5 thay bằng resolver thật).
- [ ] **Step 4:** PASS; `npm run check` → xanh.
- [ ] **Step 5: Commit** `git commit -m "Build meaning exercises in one language"`

### Task 5: Phiên học hiện nghĩa theo ngữ cảnh; danh sách từ của bộ

**Files:**
- Create: `src/features/meanings/meaningContext.ts` (`MeaningResolverContext`, `useMeaning()`), `src/features/meanings/useMeaningResolver.ts`
- Modify: `src/pages/PracticePage.tsx`, `src/features/practice/components/Flashcard.tsx`, `ChoiceQuestion.tsx`, `ChoiceParts.tsx`, `MatchQuestion.tsx`, `WritingExercise.tsx`, `SessionSummary.tsx`, `LearnSession.tsx`, `src/features/dictionary/components/EntryLabel.tsx` (prop `meaning?: string`), `src/pages/study/SetDetailPage.tsx`, `docs/ARCHITECTURE.md`
- Test: `src/pages/PracticePage.test.tsx`, `src/pages/study/StudyPages.test.tsx`, `src/features/practice/components/Flashcard.test.tsx`, `ChoiceQuestion.test.tsx`

**Interfaces:**
- Consumes: Task 1–4.
- Produces:
  - `useMeaningResolver(setId: string | null): MeaningResolver` — `buildMeaningIndex(useStudySets())`, ngôn ngữ từ cài đặt; giá trị **cố định trong suốt một phiên** (tạo khi phiên bắt đầu: `useState` khởi tạo một lần, không theo dõi thay đổi cài đặt).
  - `MeaningResolverContext` (mặc định = `dictionaryMeanings`) và `useMeaning(): MeaningResolver`.
  - `meaningText(item, exercise, meanings)`: `exercise.meaningSource === 'set'` → `meanings(item).text`, ngược lại `getMeaningLabel(item)` như hôm nay — dùng trong `ChoiceQuestion`, `ChoiceParts`, `MatchQuestion`.
  - `Flashcard`, `WritingExercise`, `SessionSummary`, `LearnSession`: `meanings(item)`; `source === 'set'` → hiện `text` (Flashcard: một dòng nghĩa của bộ, rồi danh sách nghĩa từ điển nhỏ hơn bên dưới, nhãn i18n `Dictionary`); `'dictionary'` → hiện như hôm nay.
  - `PracticePage`: `StudyPractice`/`LearnPractice` dùng `useMeaningResolver(set.id)`; phiên trộn, khó, theo loại, viết dùng `useMeaningResolver(null)`; mỗi phiên bọc trong `MeaningResolverContext.Provider` và truyền resolver vào `createPracticeSession`.
  - `SetDetailPage`: danh sách từ dùng `EntryLabel meaning={…}` với `useMeaningResolver(set.id)`; `EntryLabel` không có `meaning` thì như hôm nay.
  - `docs/ARCHITECTURE.md`: mục mới về ngôn ngữ giải nghĩa và thứ tự `resolveMeaning`.

- [ ] **Step 1: Viết test** trang (`renderWithProviders` + `contentConfig` + `fetchFn` giả trả bộ `topic-food` đã xuất bản có `meanings['word:苹果'] = { vi: 'quả táo' }` và nghĩa vi cho đủ 4 mục):
  - Cài đặt `vi`, `/practice?set=topic-food` chỉ flashcard → mặt sau thấy `quả táo`; cài đặt `en` (bộ không có `en`) → vẫn `quả táo` (fallback), và nhãn `Dictionary` + nghĩa CC-CEDICT bên dưới.
  - Chỉ `meaning-choice`, bộ có nghĩa vi cho đúng 1 mục → các phương án đều là nghĩa tiếng Anh.
  - Phiên trộn (`/practice`) có `苹果` → thấy `quả táo`.
  - Đổi cài đặt sang `en` giữa phiên → câu hiện tại không đổi chữ; phiên mới dùng cài đặt mới.
  - `/study/topic-food` danh sách từ hiện `quả táo`; HSK 1 (không có nghĩa bộ nào khác) hiện nghĩa tiếng Anh.
  - Không cấu hình Supabase → mọi trang hiện nghĩa tiếng Anh như trước.
- [ ] **Step 2:** `npx vitest run src/pages src/features/practice` → FAIL.
- [ ] **Step 3:** Viết code + tài liệu.
- [ ] **Step 4:** PASS; `npm run check` → xanh; `npm run build` → thành công.
- [ ] **Step 5: Commit** `git commit -m "Show set meanings in study sessions and set word lists"`

---

## Ghi chú phạm vi

- Không làm: dịch giao diện app sang tiếng Việt (UI vẫn en/es), dịch CC-CEDICT, nghĩa tiếng Việt trong trang từ điển / tìm kiếm / Today's Word / xuất dữ liệu, gắn ngôn ngữ cho ghi chú bộ tự tạo, câu ví dụ trong bộ chủ đề (spec 5.4, hoãn từ kế hoạch 2).
- Không có thay đổi SQL, admin hay seed.
- Sau kế hoạch này, spec admin coi như đủ; các mục còn lại của kế hoạch 2–4 (cuối các file kế hoạch) vẫn chuyển tiếp.

---

## Kết quả và việc chuyển sang kế hoạch sau

Đã làm xong 5 task + một lượt sửa sau review toàn nhánh: mỗi nghĩa mang ngôn ngữ thực sự hiển thị (`lang: 'vi' | 'en' | 'note'`) và nhiễu phải cùng `source` lẫn `lang` với đáp án; phiên dựng khi mở trang chờ nội dung tối đa 3 giây (hoặc tới khi đọc được cache có nội dung), có khoá để đồng bộ lại không làm mất phiên đang chạy; nhiễu nghĩa của bộ lấy cả từ chính phiên học (bộ từ ngoài HSK cũng có trắc nghiệm tiếng Việt); trắc nghiệm chọn chữ không có hai đáp án cùng nghĩa của bộ; thẻ Learn của bộ tự tạo không lặp ghi chú; sửa test chập chờn ở `CustomSetPages.test.tsx` (đọc storage bằng `waitFor`).

Quyết định đáng chú ý: resolver được tạo khi bắt đầu mỗi phiên (đổi ngôn ngữ giữa phiên không đổi câu đang làm; "Practice again" dùng cài đặt mới); danh sách từ của bộ thì đổi ngay; xem trước trong admin luôn tiếng Việt.

Chưa làm, kế hoạch sau cần biết:
- Phản hồi sau câu thanh điệu vẫn hiện nghĩa từ điển trong phiên của bộ.
- Danh sách từ của bộ tự tạo (`CustomItemList`) vẫn hiện nghĩa từ điển.
- Nghĩa của bộ không qua `getMeaningClues`: nghĩa giáo viên viết có chứa chính chữ Hán sẽ lộ đáp án ở câu chọn chữ và bài viết (nên thêm cảnh báo trong admin).
- Chưa có test cấp trang cho "một từ trong hai bộ có nghĩa khác nhau" (đã có ở `resolveMeaning.test.ts`).
- Phiên Practice/Difficult bấm Start trước khi nội dung về thì dùng nghĩa từ điển cho cả phiên.
- Thẻ Learn của bộ tự tạo: ghi chú của bộ tự tạo khác cũng bị ẩn khi bộ đang học không có ghi chú cho từ đó (hiếm).
- `canBuild` chỉ xét `distractorPool`.
- Ghi chú bộ tự tạo không gắn ngôn ngữ; ghi chú tiếng Anh (vd. "Book words" từ bài đọc cũ) chỉ làm nhiễu cho ghi chú khác.
- Các mục còn lại của kế hoạch 2–4 vẫn chuyển tiếp.
