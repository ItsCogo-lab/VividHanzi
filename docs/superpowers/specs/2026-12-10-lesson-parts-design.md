# Chia bài dài thành nhiều phần (app người học)

## Vì sao

Bài nhập từ giáo trình PDF có 20–32 từ. Sau bản sửa `37465c8`, mỗi bài dài 29–41 bước. Phần lớn số bước là lật thẻ từ, và các từ mới không có bài tập nghĩa hay nghe nào. Người học cần những bài vừa sức, có luyện từ ngay trong bài, mà khoá vẫn phải khớp mục lục sách.

## Cách làm đã chọn: A, app tự chia bài khi hiển thị

Hai cách đã cân nhắc nhưng không chọn:

- **B. Chia ngay lúc nhập PDF:** khoá không còn khớp sách, và phải nhập lại.
- **C. Xen bài tập vào giữa các thẻ từ trong một bài:** bài dài 50–60 bước.

Dữ liệu khoá và admin giữ nguyên. App người học chia bài ngay khi đọc khoá đã xuất bản, ở `usePublishedCourses`. Đây là chỗ duy nhất mọi trang khoá học lấy dữ liệu: lộ trình, bài học, kiểm tra vượt bài, xếp lớp, "Hôm nay". Các trang đó coi mỗi phần là một bài.

## Quy tắc chia: `splitLesson(lesson): LessonContent[]`

- **Bài từ 8 từ trở xuống** giữ nguyên, kể cả mã bài. Bài tự soạn cũ và tiến độ của người học không đổi.
- **Bài trên 8 từ** chia thành `n = ceil(số từ / 8)` phần, số từ chia đều và giữ thứ tự sách. Ví dụ 23 từ thành 8, 8, 7.
- **Mã phần:** `<mã bài>~<k>`, ví dụ `abc~2`. Tiến độ lưu theo mã bài như hiện nay, nên không phải đổi cách lưu.
- **Tên phần:** tên bài nối thêm `· Phần k/n` (tiếng Việt) hoặc `· Part k/n` (tiếng Anh, chỉ khi bài có tên tiếng Anh).
- **`meanings`:** chép đủ vào mọi phần.
- **Câu mẫu không có chỗ trống:** thuộc phần có từ của bài xuất hiện muộn nhất trong câu, để khi gặp câu thì mọi từ đã được giới thiệu. Câu không chứa từ nào của bài thuộc phần cuối. So từ theo chữ Hán trong câu.
- **Câu có chỗ trống, ghi chú ngữ pháp, hội thoại, câu hỏi:** thuộc phần cuối, vì bài điền chỗ trống đi kèm ngữ pháp và câu hỏi hỏi về hội thoại.
- **Từ không còn trong từ điển:** vẫn được chia như từ bình thường. Bước dựng bài đã tự bỏ qua những từ này.

Mỗi phần có tối đa 8 thẻ từ, nên tự có bài tập nghĩa, nghe, ghép nghĩa. Giới hạn 15 bước hiện có vẫn áp dụng cho từng phần.

## Ngoài phạm vi

- Không gom các phần lại thành một dòng "Bài 1" có thanh tiến độ trên trang khoá. Mỗi phần là một dòng riêng, dưới chương của nó.
- Admin vẫn thấy và soạn cả bài. Phần "Xem trước" trong admin không chia.
- Bài đã xuất bản mà giáo viên thêm hoặc bớt từ thì cách chia đổi theo. Người học đang học dở có thể bị lệch phần, giống như khi giáo viên sửa bài hiện nay.

## Phần để người làm tự quyết

- Viết `splitLesson` và `splitCourse` ở `src/features/courses/`.
- Có test cho: bài 8 từ không đổi; bài 23 từ ra 3 phần 8/8/7 đúng mã và tên; cách chia câu mẫu; phần cuối có đủ hội thoại, câu hỏi, ngữ pháp và câu có chỗ trống.
