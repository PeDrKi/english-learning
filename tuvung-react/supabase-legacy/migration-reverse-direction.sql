-- ============================================================
-- MIGRATION: luyện chiều Việt→Anh (sản sinh / active recall), độc lập lịch ôn
-- với chiều Anh→Việt (nhận diện) đang có sẵn.
-- Chỉ cần chạy file này nếu bạn đã tạo project Supabase từ trước.
-- Nếu tạo project mới, chỉ cần chạy supabase-schema.sql là đủ.
--
-- Vì sao cần cột riêng thay vì dùng chung ease_factor/interval_days/repetitions/due_at:
-- 2 chiều học có "đường cong quên" khác nhau (nhớ mặt chữ dễ hơn nhớ cách viết ra), nên
-- cần 2 lịch ôn độc lập cho cùng 1 từ. Hậu tố "_rev" = "reverse direction" = Việt→Anh.
-- ============================================================

alter table words add column if not exists ease_factor_rev real default 2.5;
alter table words add column if not exists interval_days_rev real default 0;
alter table words add column if not exists repetitions_rev int default 0;
alter table words add column if not exists due_at_rev timestamptz default now();
alter table words add column if not exists last_reviewed_at_rev timestamptz;

create index if not exists words_user_due_rev_idx on words (user_id, due_at_rev);

-- Các từ ĐÃ học (repetitions > 0) sẽ có due_at_rev mặc định = thời điểm chạy migration này,
-- tức là "đến hạn ngay lập tức" ở chiều Việt→Anh — nếu để vậy, TOÀN BỘ từ đã học từ trước
-- tới nay sẽ dồn cục vào hàng đợi luyện Việt→Anh ngay lần học tiếp theo, không bị giới hạn
-- "từ mới/ngày" (vì đây không phải "từ mới" — repetitions đã > 0). Để tránh dồn cục, đặt
-- due_at_rev ban đầu = due_at hiện có của từng từ: chiều Việt→Anh sẽ đến hạn cùng lúc với
-- lần ôn Anh→Việt tiếp theo của đúng từ đó, dàn trải tự nhiên theo lịch đã có sẵn thay vì
-- ập đến cùng 1 ngày. (Từ hoàn toàn mới, repetitions = 0, không bị ảnh hưởng — app chỉ đưa
-- 1 từ vào luyện Việt→Anh sau khi đã học chiều Anh→Việt ít nhất 1 lần, xem StudyPanel.jsx.)
update words set due_at_rev = due_at where repetitions > 0;

-- Ghi nhận chiều học trong nhật ký ôn tập, để sau này thống kê/độ chính xác có thể tách
-- theo từng chiều. Mặc định 'recognition' cho các dòng cũ (đã ghi trước khi có tính năng này).
alter table review_log add column if not exists direction text not null default 'recognition';
