# Thiết kế: Khoá học và bài học trên điện thoại (dự án 1/3)

Ngày: 2026-12-08 · Trạng thái: chờ duyệt

## 1. Mục đích và lý do

Chủ dự án muốn VividHanzi thành **ứng dụng học tiếng Trung từ cơ bản đến nâng
cao**, học trên điện thoại mọi nơi, theo **lộ trình gồm các bài học** — không
chỉ là công cụ ôn từ. Giáo trình đến từ tài liệu tự soạn hoặc của trung tâm
(có quyền dùng), dạng PDF.

Toàn bộ chia ba dự án nối nhau; tài liệu này là **dự án 1**:
1. **Khoá học, bài học, lộ trình cho người học** (tài liệu này) — giáo viên soạn tay được.
2. AI đọc giáo trình PDF (có chữ trước, scan sau) → tạo bản nháp khoá học theo mô hình của dự án 1.
3. Thêm dạng bài (luyện nói, chọn hình…) và giọng đọc thu sẵn.

Thành công nghĩa là: một người mới mở app trên điện thoại, học Bài 1 trong
~10 phút với chuỗi bài tập ngắn kiểu Duolingo, hôm sau thấy "Học tiếp: Bài 2"
và "Ôn hôm nay: N từ", và học được cả khi mất mạng.

## 2. Mục tiêu / Không làm / Tuyệt đối tránh

**Mục tiêu**
- Mô hình **Khoá học → Chương → Bài học**; mỗi khoá gắn trình độ (vd. HSK 1).
- Giáo viên soạn khoá học trong admin theo quy trình nháp → duyệt → xuất bản
  sẵn có; AI điền nghĩa/bản dịch tiếng Việt như các loại nội dung khác.
- Màn học một bài trên điện thoại: chuỗi 12–15 bài tập ngắn, một bài tập mỗi
  màn hình, thanh tiến độ, phản hồi ngay, câu sai được hỏi lại cuối bài, lưu
  chỗ đang học, màn tổng kết.
- **Bài tập do app tự sinh từ nội dung bài**; 5 dạng mới: nghe và chọn, xếp
  câu (ô chữ), điền chỗ trống, nghe và xếp câu, đọc hiểu.
- **Đọc thành tiếng** (`speak`) bằng giọng tiếng Trung của máy (Web Speech
  API), có nghe chậm; tự đọc khi giới thiệu từ/câu mới.
- Lộ trình mở khoá theo thứ tự; làm bài kiểm tra để vượt bài; từ đã học vào
  lịch ôn SRS sẵn có; màn hình chính có thẻ "Hôm nay".
- Ngày đầu: chọn "mới bắt đầu" hoặc kiểm tra xếp lớp nhanh, chọn mục tiêu
  phút/ngày.

**Không làm (dự án này)**
- AI đọc PDF (dự án 2); luyện nói có chấm điểm, chọn hình, giọng thu sẵn (dự án 3).
- Thông báo nhắc học và service worker offline — làm thành dự án riêng ngay
  sau (đã bàn: PWA offline), không chặn dự án này.
- Xếp hạng, thi đua, cửa hàng ảo, "tim".
- Lớp học, giao bài cho từng học viên (spec admin: giai đoạn sau).

**Tuyệt đối tránh**
- Mất tiến độ hiện có của người học (tiến độ theo `StudyItemId` giữ nguyên).
- Người học thấy khoá học chưa xuất bản; sửa nháp làm đổi bài đã xuất bản.
- Bài tập sinh ra **sai đáp án** (vd. xếp câu chấp nhận một thứ tự sai, câu
  điền chỗ trống có hai đáp án đúng) — thà không sinh bài tập đó.
- Bài học không dùng được khi máy không có giọng tiếng Trung (bài nghe phải
  tự bỏ qua, không kẹt).

## 3. Ràng buộc từ dự án hiện tại

- Stack và quy tắc như spec admin (`2026-12-07-admin-design.md`): React 19,
  TS strict, Vite, Tailwind v4, Supabase, Vitest; `src/` không import `admin/`;
  logic là hàm TS thuần có test.
- Nội dung: bảng `content`/`content_published`, loại `kind` hiện có
  `reading | topic_set | grammar` (check constraint SQL), hàm
  `content_missing_vi(kind, data)` chặn xuất bản thiếu `vi`, đồng bộ về máy
  người học qua `usePublishedContent()` (IndexedDB, offline), bộ điều hợp
  admin `admin/src/content/kinds.tsx`, AI điền `ai-fill` (dự án AI).
- Bài tập hiện có (`src/features/practice/`): flashcard, chọn nghĩa/chữ/pinyin,
  thanh điệu, ghép cặp, viết chữ; phiên học `createSessionExercises`; nghĩa
  hiển thị qua `resolveMeaning` (ngôn ngữ giải nghĩa).
- Tiến độ đồng bộ: các khoá localStorage trong `SYNCED_KEYS`
  (`src/features/sync/snapshot.ts`) → `user_data` một dòng JSON mỗi người.
- **Chưa có âm thanh**; giao diện app là tiếng Anh/Tây Ban Nha.

## 4. Các phương án đã cân nhắc

| | Mô tả | Đánh đổi |
|---|---|---|
| **A. Loại nội dung `course` + bài tập tự sinh** ✅ | Khoá học là JSON trong `content`, bài tập sinh từ từ mới, ngữ pháp, câu mẫu, hội thoại, câu hỏi | Tận dụng duyệt/xuất bản/đồng bộ/offline/AI; giáo viên ít quyền chỉnh từng câu hỏi |
| B. Như A, giáo viên soạn tay từng bài tập | Kiểm soát tối đa (như Duolingo) | Hàng nghìn bài tập mỗi khoá; AI khó sinh và khó duyệt |
| C. Bảng riêng course/unit/lesson/exercise | Truy vấn, thống kê linh hoạt | Làm lại nháp/duyệt/xuất bản/đồng bộ/offline |

**Chủ dự án chọn A.**

## 5. Thiết kế

### 5.1 Nội dung khoá học (`kind = 'course'`)

Một khoá học là **một** dòng `content` (slug = id khoá). `data`:

```ts
CourseContent {
  title: LocalizedText; description: LocalizedText
  level: number | null            // HSK 1–6 hoặc null
  chapters: { id: string; title: LocalizedText; lessons: LessonContent[] }[]
}
LessonContent {
  id: string                      // ổn định sau xuất bản (tiến độ bám vào)
  title: LocalizedText
  words: StudyItemId[]            // từ mới, trỏ vào từ điển
  meanings?: Partial<Record<StudyItemId, LocalizedText>>
  grammar: string[]               // slug ghi chú ngữ pháp (đóng gói hoặc đã xuất bản)
  sentences: LessonSentence[]     // câu mẫu: nguồn cho xếp câu/điền chỗ trống/nghe
  dialogue: ReadingContent | null // hội thoại/bài khoá, dùng lại mô hình bài đọc
  questions: { prompt: LocalizedText; options: LocalizedText[]; answer: number }[] // đọc hiểu
}
LessonSentence {
  words: ReadingContentWord[]     // đã tách từ + pinyin (như bài đọc)
  translation: LocalizedText
  blank?: number                  // chỉ số từ dùng cho "điền chỗ trống" (giáo viên chọn)
}
```

- `vi` bắt buộc (chặn gửi duyệt/xuất bản, thêm nhánh `course` vào
  `content_missing_vi` bằng migration mới + check `kind` thêm `'course'`):
  tiêu đề khoá, chương, bài; bản dịch mọi câu mẫu; prompt và đáp án câu hỏi;
  tiêu đề + bản dịch câu của hội thoại (như `reading`). Nghĩa từng từ: cảnh báo.
- Id chương/bài: slug ngắn sinh khi tạo, **không đổi** sau lần xuất bản đầu
  (kiểm tra TS: bài đã xuất bản không được biến mất id khi gửi duyệt lại — chỉ
  cảnh báo, như topic set).

### 5.2 Sinh bài tập cho một bài (hàm thuần)

`buildLessonSteps(lesson, deps) → LessonStep[]` (12–15 bước, deterministic
theo `random` tiêm vào):

1. Với mỗi từ mới (theo thứ tự, xen kẽ): **giới thiệu từ** (thẻ Learn), rồi
   1–2 bài dùng lại dạng sẵn có (chọn nghĩa, ghép cặp ≤ 4 cặp, nghe và chọn).
2. Mỗi điểm ngữ pháp: **thẻ ngữ pháp** (ghi chú ngữ pháp rút gọn) rồi 1 bài
   **điền chỗ trống** từ câu mẫu có `blank`.
3. Câu mẫu: **xếp câu** (dịch Việt → bấm ô chữ Hán đúng thứ tự, thêm 1–2 ô
   nhiễu từ từ mới của bài), **nghe và xếp câu**.
4. 1 bước **viết chữ** (2–3 chữ của từ mới đầu tiên chưa viết lần nào).
5. **Hội thoại** (màn đọc sẵn có, nghe từng câu) rồi các **câu hỏi đọc hiểu**.
6. Câu sai → đưa lại cuối bài (tối đa 2 lần mỗi câu).

Quy tắc an toàn (Tuyệt đối tránh):
- Xếp câu chấm theo **chuỗi chữ ghép lại**, không theo vị trí ô (hai ô cùng
  chữ hoán đổi vẫn đúng); câu > 12 ô bị bỏ.
- Điền chỗ trống chỉ sinh khi có `blank`; phương án nhiễu lấy từ từ khác của
  bài, loại phương án làm câu vẫn đúng nghĩa (cùng chữ với đáp án) .
- Không có giọng `zh` → bỏ các bước nghe (không kẹt), hiện một dòng thông báo.
- Thiếu dữ liệu cho một dạng → bỏ dạng đó; bài vẫn có ≥ 1 bước.

### 5.3 Âm thanh

`speak(text, { rate })` trong `src/features/speech/` bọc `speechSynthesis`
(`zh-CN`, chọn giọng `zh` tốt nhất có sẵn), `canSpeak(): boolean`; một chỗ để
sau này thay bằng âm thanh thu sẵn (dự án 3). Nút 🔊 và 🐢 (chậm, rate 0.6).
Tự đọc khi giới thiệu từ/câu (tắt được trong Settings).

### 5.4 Trải nghiệm người học

- **Trang Khoá học** (tab mới thay vị trí phù hợp trên thanh điều hướng): danh
  sách khoá đã xuất bản theo trình độ; trong khoá: chương → bài, trạng thái
  (khoá 🔒 / đang học / xong ✓), nút **Học tiếp**.
- **Màn học bài**: toàn màn hình, thanh tiến độ, nút to ở nửa dưới, thoát
  được (lưu bước), phản hồi đúng/sai + giải thích ngắn + âm thanh + rung nhẹ
  (`navigator.vibrate` nếu có). Màn tổng kết: số từ mới, % đúng, từ khó,
  chuỗi ngày, "Học bài tiếp" / "Để mai".
- **Hoàn thành bài**: đi hết các bước với ≥ 80% đúng ở lần trả lời đầu. Từ mới
  của bài ghi vào tiến độ SRS sẵn có (như "Learn" hiện nay).
- **Mở khoá**: bài kế tiếp trong khoá mở khi bài trước xong; **kiểm tra vượt
  bài** (10 câu sinh từ bài đó) đạt ≥ 80% → đánh dấu xong.
- **Màn hình chính — thẻ "Hôm nay"**: Học tiếp (bài đang dở/kế tiếp), Ôn hôm
  nay (N từ đến hạn — SRS sẵn có), chuỗi ngày, mục tiêu ngày.
- **Ngày đầu**: khi chưa có tiến độ khoá học — chọn khoá ("Mới bắt đầu" →
  khoá trình độ thấp nhất; hoặc kiểm tra xếp lớp: 15 câu lấy từ bài đầu mỗi
  chương, dừng ở chương đầu tiên sai ≥ 40%) và mục tiêu 5/10/15 phút.

### 5.5 Tiến độ khoá học

Khoá localStorage mới `hanzivocab.courses` thêm vào `SYNCED_KEYS`:
`{ [courseSlug]: { lessons: { [lessonId]: { status: 'done', at: ISO, score: number } }, current?: { lessonId, step: number } } }`
— gộp khi đồng bộ: `done` thắng, `at` mới hơn thắng; `current` của thiết bị
sửa sau thắng. Bài đã gỡ xuất bản vẫn giữ tiến độ.

### 5.6 Admin

- Bộ điều hợp `courseKind` (parse/validate/diff/preview) trong `kinds.tsx`;
  danh sách nội dung có "Tạo khoá học mới".
- Trình soạn khoá học: cây chương/bài (thêm, đổi tên, lên/xuống, xoá bài
  chưa xuất bản); trình soạn bài: chọn từ mới (tìm từ điển như bộ từ), chọn
  điểm ngữ pháp (danh sách ghi chú), câu mẫu (dán chữ Hán → tách từ + pinyin
  như bài đọc, chọn ô làm chỗ trống), hội thoại (dùng lại trình soạn bài đọc),
  câu hỏi đọc hiểu; **xem trước** = chạy chính màn học bài của người học.
- Nút **AI hoàn thiện nội dung** cho khoá học (nghĩa từ, bản dịch câu mẫu,
  hội thoại) — mở rộng `ai-fill` với `kind: 'course'`.

### 5.7 Các trường hợp biên (quyết định của mình)

- **Tham chiếu sống:** từ điển và ghi chú ngữ pháp được tham chiếu theo id,
  không chép vào bài. Quy tắc "sửa nháp không đổi bài đã xuất bản" áp dụng cho
  nội dung của chính khoá học; ghi chú ngữ pháp có quy trình duyệt riêng nên
  bản đã xuất bản của nó được dùng. Ghi chú bị gỡ → bỏ thẻ ngữ pháp đó.
- **Xoá/sắp lại bài:** bài đã từng xuất bản không xoá được (chỉ bài chưa xuất
  bản); sắp lại thứ tự được. Một bài **mở** khi: là bài đầu khoá, hoặc bài
  liền trước (theo thứ tự hiện tại) đã xong, hoặc có bài nào sau nó đã xong
  (chèn bài mới không khoá người đã học qua). Id lạ trong tiến độ bị bỏ qua.
- **Tính điểm:** 80% tính trên các câu thực sự đã hỏi ở lần trả lời đầu (bước
  nghe bị bỏ thì không tính). Kiểm tra vượt bài chỉ hiện khi bài sinh được ≥ 5
  câu hỏi.
- **Học tiếp đúng chỗ:** `current` lưu `{ lessonId, step, seed }`; dựng lại
  các bước bằng cùng `seed` rồi nhảy tới `step`. Nội dung bài đổi (bản xuất
  bản mới) → bắt đầu lại bài đó.
- **Xếp lớp:** các bài trước điểm dừng được đánh dấu xong (như vượt bài), từ
  của chúng **không** đưa vào lịch ôn SRS (người học chưa thực sự học trong app).
- **Thanh điều hướng (5 mục trên điện thoại):** Trang chủ · **Khoá học** · Ôn
  tập (tab Study hiện nay) · Từ điển · Tôi. Bài đọc chuyển vào trong tab Ôn
  tập (một mục "Bài đọc"), đường dẫn `/readings` giữ nguyên.
- **Nghĩa trong bài học:** phiên học một bài dùng `resolveMeaning` với ngữ
  cảnh = bài đó (`lesson.meanings` như nghĩa của bộ), rồi các quy tắc sẵn có
  (ngôn ngữ giải nghĩa, bộ chủ đề, từ điển).

## 6. Để lại cho người làm (builder) quyết định

- Thứ tự xen kẽ chính xác các bước, số bài tập mỗi dạng (giữ 12–15 bước).
- Giao diện cây chương/bài trong admin; cách chọn giọng đọc tốt nhất.
- Chia nhỏ thành các kế hoạch triển khai (gợi ý: mô hình + sinh bài tập →
  màn học bài + âm thanh → khoá học/lộ trình/thẻ Hôm nay → admin soạn khoá
  học → ngày đầu/xếp lớp).

## 7. Giao diện tiếng Việt

- **Chủ dự án quyết định bỏ tiếng Tây Ban Nha** (`src/i18n/es.ts`).
- Thêm `src/i18n/vi.ts` (cùng khoá với `en.ts`, `i18n.test.ts` kiểm), cài đặt
  "Ngôn ngữ giao diện" (Tiếng Việt / English), mặc định tiếng Việt khi trình
  duyệt là tiếng Việt (cùng quy tắc với ngôn ngữ giải nghĩa). Màn hình bài học
  viết chuỗi `vi` từ đầu; chuỗi cũ dịch một lần (AI + soát). *(Đề xuất của
  mình, hiểu từ việc bỏ tiếng Tây Ban Nha — chủ dự án sửa nếu không đúng.)*
