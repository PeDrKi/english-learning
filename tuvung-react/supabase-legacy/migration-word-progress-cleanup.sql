-- ============================================================
-- DỌN DẸP (TUỲ CHỌN, KHÔNG HOÀN TÁC ĐƯỢC) — chỉ chạy sau khi:
--   1) Đã chạy migration-word-progress.sql,
--   2) Đã deploy bản code app dùng word_progress,
--   3) Đã dùng thử vài ngày và xác nhận việc học/thống kê vẫn đúng cho mọi người,
--   4) Câu kiểm tra dưới đây ra 2 số BẰNG NHAU:
--
--   select (select count(*) from words) as so_tu,
--          (select count(*) from word_progress) as so_dong_tien_trinh;
--
-- File này xoá HẲN các cột SRS/quiz cũ trên `words` (đã có bản sao đầy đủ bên
-- word_progress từ migration-word-progress.sql) — dữ liệu ở các cột này sẽ MẤT VĨNH VIỄN
-- sau khi chạy. Không bắt buộc phải chạy file này — để lại các cột cũ (không dùng tới,
-- vô hại) cũng không sao.
-- ============================================================

alter table words drop column if exists ease_factor;
alter table words drop column if exists interval_days;
alter table words drop column if exists repetitions;
alter table words drop column if exists due_at;
alter table words drop column if exists last_reviewed_at;
alter table words drop column if exists ease_factor_rev;
alter table words drop column if exists interval_days_rev;
alter table words drop column if exists repetitions_rev;
alter table words drop column if exists due_at_rev;
alter table words drop column if exists last_reviewed_at_rev;
alter table words drop column if exists quiz_correct;
alter table words drop column if exists quiz_wrong;

drop index if exists words_user_due_idx;
drop index if exists words_user_due_rev_idx;
