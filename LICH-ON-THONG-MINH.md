# Lịch ôn thông minh — ghi chú cho chủ dự án

> Tài liệu nội bộ. Phần "Dự thảo chính sách quyền riêng tư" ở cuối **chỉ là bản nháp, CẦN người có chuyên môn
> pháp lý xem lại** trước khi đăng lên web.

## Trạng thái hiện tại (bản này)

- App **đang thu thập dữ liệu**. **Chưa có** lịch ôn riêng cho từng người: mọi người vẫn dùng bộ tham số FSRS-6
  mặc định (`tuvung-react/src/lib/fsrs.js`). Mọi câu chữ trong app phải nói đúng như vậy.
- Người học thấy:
  - **Thông báo "Có gì mới"** (1 lần / tài khoản, cả người mới đăng ký): giải thích, nút "Đã hiểu" và "Tìm hiểu thêm".
  - **Cài đặt → Lịch ôn thông minh:** công tắc bật/tắt, những gì được dùng / không dùng, nút tải lịch sử ôn
    của chính mình (JSON / CSV).
  - **Trang `/smart-schedule`** ("Lịch ôn thông minh" trong menu): có gì mới, cách xếp lịch, dữ liệu, ẩn danh,
    quyền tắt.
  - **Thống kê:** "Đã ôn N/1000 lượt để mở lịch ôn riêng" (chỉ tính lượt chấm ở tab Học).
  - Một dòng giới thiệu ở màn đăng nhập.
- Quản trị → Tổng quan có thẻ **"Dữ liệu FSRS"**: tổng lượt chấm, số người đạt 400 / 1000 lượt, số người đã tắt.
  Chỉ là số gộp.

## Dữ liệu được ghi (migration 030)

| Bảng            | Cột mới                   | Ý nghĩa                                                          |
| --------------- | ------------------------- | ---------------------------------------------------------------- |
| `review_log`    | `answer_ms`               | Thời gian từ lúc thẻ / câu hỏi hiện ra tới lúc trả lời (≤ 1 giờ) |
| `review_log`    | `wrong_answer`            | Đáp án sai đã chọn (Quiz) / đã gõ (Chính tả), ≤ 200 ký tự        |
| `review_log`    | `session_id`              | uuid ngẫu nhiên của một lần mở app                               |
| `user_settings` | `personalization_enabled` | Mặc định `true`. Tắt → 3 cột trên không được ghi cho người đó    |
| `user_settings` | `ml_notice_seen_at`       | Lúc bấm "Đã hiểu" / "Tìm hiểu thêm" ở thông báo                  |

Các cột cũ vẫn như trước: `user_id`, `word_id` / `phrase_id`, `quality` (0–3), `direction`, `source`
(`study` / `quiz` / `spelling`), `reviewed_at`. Migration chỉ **thêm cột**, không xoá hay sửa dữ liệu cũ.

## Quy tắc BẮT BUỘC khi xuất dữ liệu để phân tích / huấn luyện

1. **Chỉ lấy người đang bật:** `coalesce(user_settings.personalization_enabled, true) = true`.
2. **Ẩn danh:** thay `user_id`, `word_id`, `phrase_id` bằng mã băm có muối (muối giữ riêng, không đưa vào file
   xuất). **Không** xuất email, tên, nội dung từ / câu, bài đọc, `wrong_answer` dạng chữ thô (nếu cần thì chỉ
   xuất cờ "đúng / sai" hoặc mã băm).
3. Huấn luyện FSRS chỉ dùng `source = 'study'` (Quiz / Chính tả không đi qua mô hình trí nhớ).
4. Không gửi dữ liệu thô cho bên thứ ba; chạy công cụ (VD FSRS Optimizer) trên máy của chủ dự án.
5. **Không** bật `REVIEW_LOG_RETENTION_DAYS` (hoặc đặt ≥ 730) nếu còn muốn giữ dữ liệu để huấn luyện.

Câu thống kê CHỈ ĐỌC để xem đã đủ dữ liệu chưa (chạy trong SQL Editor của Neon):

```sql
with per_user as (
  select r.user_id, count(*) filter (where r.source = 'study') as n
    from review_log r left join user_settings s on s.user_id = r.user_id
   where coalesce(s.personalization_enabled, true)
   group by r.user_id
)
select count(*) as so_nguoi, count(*) filter (where n >= 1000) as nguoi_tu_1000,
       percentile_cont(0.5) within group (order by n) as trung_vi, sum(n) as tong_luot
  from per_user;
```

## Bước tiếp theo (chưa làm)

- Bảng `user_fsrs_params` (tham số riêng, thời điểm huấn luyện, số lượt, chỉ số so với mặc định) và FE đọc tham
  số thay cho mặc định khi có.
- Huấn luyện: ban đầu chạy FSRS Optimizer ngoại tuyến trên dữ liệu đã ẩn danh; chỉ áp dụng tham số mới nếu dự đoán
  tốt hơn mặc định (log loss / RMSE trên 20% lượt ôn mới nhất). Không tính lại lịch cũ — áp dụng từ lần ôn kế tiếp.
- Khi bật thật: cập nhật câu chữ trong app (`locales/*/smart.js`) — bỏ chữ "chưa được bật".

## Dự thảo đoạn chính sách quyền riêng tư — CẦN XEM LẠI VỀ PHÁP LÝ

> **Lịch ôn thông minh.** Để cải thiện lịch ôn tập, chúng tôi ghi lại lịch sử ôn của bạn: điểm bạn tự chấm, chiều
> học, thời điểm ôn, thời gian trả lời và đáp án sai trong Quiz / Chính tả, cùng một mã ngẫu nhiên cho mỗi lần mở
> ứng dụng. Khi phân tích để cải thiện lịch ôn, dữ liệu được ẩn danh và không kèm email, tên hay nội dung từ vựng
> của bạn. Chúng tôi không bán và không chia sẻ dữ liệu này với bên thứ ba. Bạn có thể tắt tính năng bất cứ lúc
> nào trong Cài đặt → Lịch ôn thông minh; khi tắt, ứng dụng ngừng ghi thời gian trả lời / đáp án sai và không
> dùng dữ liệu của bạn để phân tích. Bạn có thể tải toàn bộ lịch sử ôn của mình trong cùng mục Cài đặt. Khi xoá
> tài khoản, toàn bộ lịch sử ôn của bạn bị xoá theo.

Điểm cần người có chuyên môn xem lại: căn cứ xử lý và hình thức đồng ý theo Nghị định 13/2023/NĐ-CP về bảo vệ dữ
liệu cá nhân (bật mặc định + cho phép tắt có đủ không, hay cần đồng ý chủ động); thời hạn lưu trữ; người dùng
dưới 18 tuổi; quy trình khi người dùng yêu cầu xoá dữ liệu; nơi lưu trữ (Neon / Render ở nước ngoài).
