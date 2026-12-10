# Thiết kế: Nhập giáo trình PDF thành bản nháp khoá học (dự án 2/3)

Ngày: 2026-12-09 · Trạng thái: đã duyệt (2026-12-10)

## 1. Mục đích và lý do

Dự án 1 (`2026-12-08-courses-design.md`) cho giáo viên soạn khoá học bằng tay trong admin. Soạn tay một giáo trình 100–150 trang mất rất nhiều thời gian. Dự án này cho giáo viên **chọn một file PDF giáo trình, AI dựng sẵn bản nháp khoá học** theo đúng mô hình của dự án 1. Giáo viên **chỉ cần sửa lại chút ít rồi gửi duyệt** (chủ dự án chốt đây là tiêu chí "đủ tốt").

- Giáo trình có **nhiều file PDF khác nhau, bố cục khác nhau**. Công cụ không được viết riêng cho một cuốn.
- Một khoá có thể ghép từ nhiều PDF: nhập PDF vào **một khoá nháp đã có**, thêm chương vào cuối.
- PDF mẫu để phát triển và kiểm thử: *Elementary Chinese I* (Wenying Zhou, MSU, 2022, 146 trang, xuất từ Pressbooks, giấy phép CC BY-NC 4.0). Bố cục: phần nhập môn (thanh điệu, pinyin), rồi 7 bài × 2 hội thoại. Mỗi hội thoại khoảng 8 trang: lời thoại giản thể (kèm bảng phồn thể lặp lại), bảng từ vựng (Chữ Hán | Pinyin | nghĩa tiếng Anh), ghi chú ngữ pháp, ghi chú văn hoá. Audio và H5P bị loại khỏi PDF.

Thành công nghĩa là: với PDF mẫu, giáo viên duyệt dàn ý, bấm dựng, và nhận 14 bài mà phần lớn chỉ cần sửa vài nghĩa hoặc vài câu hỏi trước khi gửi duyệt. Trình soạn không báo lỗi chặn nào, trừ những chỗ sách thật sự có vấn đề.

## 2. Mục tiêu / Không làm / Tuyệt đối tránh

**Mục tiêu**
- Admin: trong trình soạn khoá học, nút "Nhập từ PDF". Chọn file, trình duyệt tách chữ theo trang, AI đề xuất dàn ý, giáo viên sửa dàn ý, AI dựng từng bài vào khoá nháp.
- Mỗi bài dựng sẵn: tên bài, từ mới (id từ điển), nghĩa tiếng Việt, hội thoại (có người nói, pinyin, bản dịch tiếng Việt), câu mẫu, câu hỏi đọc hiểu tiếng Việt, slug ngữ pháp khớp với ghi chú có sẵn.
- Ghi rõ những gì AI không chắc, để giáo viên biết chỗ cần nhìn.

**Không làm (dự án này)**
- PDF scan / OCR. Chỉ PDF có lớp chữ; PDF không có chữ thì báo rõ và dừng.
- Tạo ghi chú ngữ pháp mới (chủ dự án chọn: chỉ khớp với ghi chú có sẵn). Điểm ngữ pháp không khớp được liệt kê cho giáo viên.
- Ghi chú văn hoá (mô hình khoá học chưa có chỗ chứa).
- Audio, hình ảnh, bài tập trong sách (app tự sinh bài tập từ nội dung bài).
- Gửi nguyên file PDF cho model đọc PDF (cách 3, để dành nếu sau này cần đọc bản scan).

**Tuyệt đối tránh**
- **Chép pinyin hoặc nghĩa từ sách làm dữ liệu chuẩn.** Sách mẫu có lỗi pinyin (王 ghi "wǎng", 觉得 ghi "jué dé", 点儿 ghi "diǎn ér", dấu ĭ/ă lẫn với ǐ/ǎ). Pinyin của từ mới lấy từ từ điển của app; pinyin câu lấy bằng `draftSentence` như trình soạn bài đọc.
- **Tự xuất bản.** Kết quả luôn là bản nháp; quy trình nháp → duyệt → xuất bản giữ nguyên.
- **Bịa nội dung không có trong sách** cho hội thoại, từ mới, câu mẫu. Riêng câu hỏi đọc hiểu là AI soạn mới (dựa trên hội thoại).
- **Ghi đè nội dung giáo viên đã soạn.** Nhập PDF chỉ thêm chương mới.
- **Gửi file PDF lên server.** Chỉ chữ đã tách được gửi qua Edge Function.

## 3. Ràng buộc

- Edge Function `ai-fill` hiện tại: API kiểu OpenAI (`base_url`, `model`, khoá trong secret), mỗi lần gọi tối đa 4000 token trả về, hết hạn sau 60 giây, giới hạn đầu vào 40.000 ký tự. Đã kiểm tra quyền `is_teacher_or_admin` và ghi `ai_usage`.
- Nhà cung cấp AI do admin cấu hình (`ai_providers`, một cái đang dùng). Không giả định model cụ thể; model phải xử lý được khoảng 40.000 ký tự đầu vào và trả JSON.
- Admin là app riêng (`admin/`), chạy trên máy tính, giao diện tiếng Việt. Thư viện thêm vào chỉ được vào bản admin, không vào app người học.
- Nội dung khoá học phải qua `validateCourse` (dự án 1 và các sửa ngày 2026-12-09). Câu hỏi đọc hiểu cần có hội thoại.
- Giấy phép giáo trình là trách nhiệm của giáo viên (ô "Tôi có quyền đăng nội dung này" sẵn có). Trường "Nguồn" của khoá được điền sẵn từ tên file / metadata PDF để ghi công tác giả.

## 4. Cách làm đã chọn và các cách đã cân nhắc

Chủ dự án chọn **cách 1**.

1. **Làm trong admin (đã chọn).** Trình duyệt tách chữ bằng pdf.js. AI làm hai lượt (dàn ý, rồi từng bài) qua Edge Function. Giáo viên tự làm được, dùng lại trình soạn, quy trình duyệt và nhà cung cấp AI sẵn có. Đổi lại, bản admin nặng thêm pdf.js và phải chia việc cho vừa giới hạn mỗi lần gọi AI.
2. **Lệnh trên máy** (`npm run course:import file.pdf`, giống `content:seed`). Nhanh làm nhất, không vướng giới hạn thời gian, nhưng giáo viên không tự chạy được. Loại vì không khớp với "giáo viên sửa chút ít rồi gửi duyệt".
3. **Gửi nguyên PDF cho model đọc PDF** (Claude, Gemini). Hiểu bố cục và bảng tốt hơn, sau này đọc được bản scan. Loại vì API kiểu OpenAI không có chuẩn chung gửi PDF (gắn chặt một nhà cung cấp), tốn hơn nhiều, và file lớn dễ vượt giới hạn.

## 5. Luồng cho giáo viên

1. Trong trình soạn khoá học (khoá nháp mới hoặc đã có), bấm **"Nhập từ PDF"**, chọn file.
2. Trình duyệt tách chữ từng trang. Hiện số trang và cảnh báo nếu nhiều trang không có chữ (có thể là bản scan); nếu gần như không có chữ thì dừng với thông báo "PDF này không có lớp chữ (có thể là bản scan)".
3. **Dàn ý.** AI đọc chữ đã tách và đề xuất: các chương (tên tiếng Việt), mỗi chương các bài, mỗi bài một khoảng trang. Phần không phải bài học (lời nói đầu, mục lục, phụ lục, phần nhập môn phát âm) được đánh dấu "bỏ qua". Giáo viên sửa: đổi tên, đổi khoảng trang, gộp, xoá, bỏ chọn bài.
4. **Dựng.** Giáo viên bấm "Dựng các bài đã chọn". AI dựng từng bài một, có thanh tiến độ, dừng được giữa chừng. Bài dựng xong được thêm ngay vào khoá nháp (chương mới ở cuối), không chờ cả cuốn.
5. Mỗi bài có một **danh sách cần xem** (xem mục 7). Sau đó giáo viên dùng trình soạn bài như bình thường: "AI hoàn thiện nội dung" cho nghĩa còn trống, xem thử, lưu nháp, gửi duyệt.

```
Nhập từ PDF — Elementary-Chinese-I.pdf (146 trang)
Dàn ý đề xuất                                        Trang
[x] Chương 1: Làm quen
      [x] Bài 1: Gặp nhau lần đầu                     19–29
      [x] Bài 2: Bạn từ đâu đến?                      30–42
[x] Chương 2: Gia đình và nghề nghiệp
      ...
[ ] (bỏ qua) Nhập môn: thanh điệu, pinyin, chữ Hán    5–17
                                    [Dựng 14 bài đã chọn]
```

## 6. Dựng một bài

Đầu vào: chữ của các trang trong khoảng trang của bài (đã bỏ số trang, tiêu đề lặp đầu/cuối trang). Một lần gọi AI trả JSON gồm:

- `title`: tên bài tiếng Việt (và tiếng Anh nếu sách có).
- `vocabulary`: danh sách chữ Hán của từ mới, đúng như sách (khi sách ghi "giản thể/phồn thể", chỉ lấy giản thể).
- `dialogue`: các lượt thoại theo thứ tự, mỗi lượt có người nói (tên trong sách) và câu chữ Hán giản thể, kèm bản dịch tiếng Việt từng câu.
- `sentences`: 3–6 câu mẫu, chọn từ hội thoại hoặc ví dụ trong sách (chữ Hán + bản dịch tiếng Việt).
- `grammarPoints`: tên các điểm ngữ pháp sách nêu (ngắn, kèm cấu trúc chữ Hán nếu có).
- `questions`: 2–4 câu hỏi đọc hiểu về hội thoại, tiếng Việt, mỗi câu 2–4 lựa chọn, một đáp án.

App xử lý kết quả, không tin AI về dữ liệu ngôn ngữ:
- **Từ mới:** tra từng chữ Hán trong từ điển (bộ đầy đủ). Ưu tiên mục từ (`word:`) hơn mục chữ đơn khi cả hai cùng tồn tại (cùng quy tắc với ô tìm từ, commit `67fb86b`). Không tìm thấy thì không thêm và ghi vào danh sách cần xem. Nghĩa tiếng Việt để trống cho bước "AI hoàn thiện nội dung" sẵn có, hoặc điền ngay nếu builder thấy gộp được vào cùng lần gọi mà vẫn vừa giới hạn.
- **Hội thoại và câu mẫu:** chữ Hán đi qua `draftSentence` (tách từ + pinyin như trình soạn bài đọc); người nói thành `paragraph.speaker`. Bản dịch tiếng Việt lấy từ AI.
- **Ngữ pháp:** khớp `grammarPoints` với các ghi chú ngữ pháp có sẵn (bộ 31 ghi chú trong `src/data/grammar.ts` và các ghi chú đã xuất bản) thành `lesson.grammar`. Điểm không khớp được ghi vào danh sách cần xem.
- **Câu hỏi:** chỉ giữ khi bài có hội thoại; bỏ câu có lựa chọn trùng nhau.

## 7. Danh sách cần xem (mỗi bài)

Hiện trong trình soạn ngay sau khi dựng, để giáo viên khỏi phải đọc lại cả bài:
- Từ trong sách không tìm thấy trong từ điển.
- Điểm ngữ pháp sách nêu mà không có ghi chú tương ứng.
- Câu không tách được pinyin chắc chắn (cùng cơ chế "pinyin cần kiểm tra" của trình soạn bài đọc).
- Phần AI không trả được (ví dụ không tìm thấy hội thoại trong khoảng trang).

Các lỗi của `validateCourse` vẫn hiện như hiện nay.

## 7b. Lưu kết quả (quyết định của Claude, chủ dự án có thể sửa)

- **Mỗi bài dựng xong được lưu nháp lên server ngay** (dùng `saveContent` sẵn có, với `updated_at` để chặn ghi đè). Lý do: một lần nhập tốn tới vài chục lần gọi AI; đóng tab giữa chừng không được làm mất phần đã trả tiền. Trong lúc đang dựng, trình soạn khoá ở chế độ chỉ xem (hộp nhập PDF chiếm màn hình), để không có hai luồng sửa cùng lúc.
- Chỉ nhập được khi khoá đang ở trạng thái giáo viên được sửa (nháp hoặc cần sửa), như nút "Lưu nháp" hiện nay.
- Dừng giữa chừng hoặc lỗi: các bài đã dựng vẫn ở trong khoá; giáo viên mở lại "Nhập từ PDF" với cùng file thì các bài đã dựng được đánh dấu và có thể dựng tiếp phần còn lại.
- **Danh sách cần xem** được lưu trong trình duyệt của giáo viên (localStorage của admin, theo id nội dung và id bài), không đưa vào dữ liệu khoá học (để `parseCourseContent` và bản xuất bản không đổi). Mỗi mục có thể đánh dấu "đã xem". Mất khi đổi máy hoặc xoá dữ liệu trình duyệt; chấp nhận được vì lỗi chặn thật vẫn do `validateCourse` báo.

## 8. Phần do chủ dự án quyết

- Cách 1 (trong admin, pdf.js, AI hai lượt qua Edge Function).
- Ngữ pháp: chỉ khớp với ghi chú có sẵn, không tạo ghi chú mới.
- Nhiều PDF khác bố cục; nhập vào khoá nháp đã có, thêm chương.
- Tiêu chí: giáo viên chỉ sửa chút ít rồi gửi duyệt.
- Giới hạn AI: dùng chung `AI_DAILY_LIMIT` (mặc định 50 lần gọi mỗi người mỗi ngày). Mỗi lần gọi khi nhập PDF tính như một lần gọi `ai-fill`. Không thêm bộ đếm riêng; admin nâng giới hạn nếu cần. Khi bị chặn (429) giữa chừng, các bài đã dựng vẫn giữ và dựng tiếp được hôm sau (mục 7b). `docs/ADMIN.md` ghi thêm: một giáo trình khoảng 150 trang cần chừng 15–35 lần gọi.

## 9. Để lại cho builder quyết định

- Tác vụ AI mới nằm trong `ai-fill` (thêm loại yêu cầu) hay Edge Function riêng; định dạng prompt và JSON. Phải giữ: kiểm tra quyền giáo viên, ghi `ai_usage`, khoá API chỉ ở server.
- Cách dàn ý đọc được sách dài hơn giới hạn đầu vào: dùng mục lục / bookmark của PDF nếu có, chỉ gửi vài dòng đầu mỗi trang, hoặc chia nhiều lần gọi rồi ghép.
- Cách chia một bài dài hơn giới hạn một lần gọi.
- Lọc tiêu đề và số trang lặp; xử lý bảng phồn thể lặp lại.
- Nơi lưu dàn ý khi giáo viên chưa dựng xong (trong bộ nhớ trang là đủ, hay lưu lại).
- Chia thành các kế hoạch triển khai (gợi ý: tách chữ PDF + dàn ý → dựng một bài + xử lý kết quả → danh sách cần xem + tích hợp trình soạn).
