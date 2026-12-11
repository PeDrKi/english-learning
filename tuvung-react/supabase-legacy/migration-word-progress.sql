-- ============================================================
-- MIGRATION: tách tiến trình học (SRS 2 chiều + thống kê quiz) ra khỏi bảng `words`,
-- sang bảng `word_progress` riêng — GIAI ĐOẠN 2 trong lộ trình "Nhóm học tập".
--
-- VÌ SAO: giai đoạn 3 sắp tới sẽ cho phép NHIỀU người cùng học chung 1 bộ từ do
-- trưởng nhóm soạn. Nếu tiến trình học (ease_factor/due_at/...) vẫn nhúng thẳng trong
-- `words` như hiện nay, 1 từ chỉ có thể có ĐÚNG 1 lịch ôn — không thể vừa dùng chung nội
-- dung vừa để mỗi người tự có lịch ôn riêng. Tách bảng giải quyết đúng vấn đề này:
-- `words` từ nay CHỈ còn nội dung (word/meaning/ipa/...), còn `word_progress` giữ lịch
-- ôn — 1 dòng cho MỖI CẶP (từ, người học), không phải 1 dòng cho mỗi từ nữa.
--
-- QUAN TRỌNG — ĐỌC KỸ TRƯỚC KHI CHẠY:
--   1) File này KHÔNG xoá cột cũ trên `words` — chỉ tạo bảng mới rồi COPY dữ liệu
--      sang, dữ liệu cũ vẫn còn nguyên vẹn nếu có gì sai sót.
--   2) Từ khi chạy file này, BẮT BUỘC phải dùng bản code app đã cập nhật theo
--      word_progress (không tương thích ngược với bản code cũ như các migration khác
--      — đây là thay đổi CẤU TRÚC lõi, không phải tính năng tuỳ chọn).
--   3) Sau khi chạy xong, kiểm tra lại bằng câu lệnh ở cuối file. Chỉ khi số liệu khớp,
--      mới yên tâm là đã chuyển xong toàn bộ tiến trình học của mọi người.
--   4) Việc XOÁ hẳn cột cũ trên `words` là 1 file RIÊNG (migration-word-progress-cleanup.sql)
--      — cố ý tách ra, chỉ chạy sau khi đã thật sự yên tâm mọi thứ ổn định.
-- ============================================================

-- Đảm bảo các cột "_rev" và quiz tồn tại dù bạn đã chạy migration-reverse-direction.sql
-- hay chưa — file này tự đủ, không bắt buộc phải chạy đúng thứ tự với các migration khác.
alter table words add column if not exists ease_factor_rev real default 2.5;
alter table words add column if not exists interval_days_rev real default 0;
alter table words add column if not exists repetitions_rev int default 0;
alter table words add column if not exists due_at_rev timestamptz default now();
alter table words add column if not exists last_reviewed_at_rev timestamptz;
alter table words add column if not exists quiz_correct int default 0;
alter table words add column if not exists quiz_wrong int default 0;

create table if not exists word_progress (
  id uuid primary key default gen_random_uuid(),
  word_id uuid references words(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,

  -- SRS state — chiều Anh→Việt (nhận diện)
  ease_factor real default 2.5,
  interval_days real default 0,
  repetitions int default 0,
  due_at timestamptz default now(),
  last_reviewed_at timestamptz,

  -- SRS state — chiều Việt→Anh (sản sinh)
  ease_factor_rev real default 2.5,
  interval_days_rev real default 0,
  repetitions_rev int default 0,
  due_at_rev timestamptz default now(),
  last_reviewed_at_rev timestamptz,

  -- thống kê quiz
  quiz_correct int default 0,
  quiz_wrong int default 0,

  unique (word_id, user_id)
);
create index if not exists word_progress_user_due_idx on word_progress (user_id, due_at);
create index if not exists word_progress_user_due_rev_idx on word_progress (user_id, due_at_rev);
create index if not exists word_progress_word_idx on word_progress (word_id);

alter table word_progress enable row level security;
drop policy if exists "word_progress_select_own" on word_progress;
drop policy if exists "word_progress_insert_own" on word_progress;
drop policy if exists "word_progress_update_own" on word_progress;
drop policy if exists "word_progress_delete_own" on word_progress;
create policy "word_progress_select_own" on word_progress for select using (auth.uid() = user_id);
create policy "word_progress_insert_own" on word_progress for insert with check (auth.uid() = user_id);
create policy "word_progress_update_own" on word_progress for update using (auth.uid() = user_id);
create policy "word_progress_delete_own" on word_progress for delete using (auth.uid() = user_id);
-- Ghi chú: chưa mở quyền cho trưởng nhóm xem tiến trình của thành viên ở đây — đó là
-- việc của giai đoạn 4 (dashboard), cố ý để riêng để không gộp quá nhiều thay đổi rủi ro
-- cao vào 1 migration.

-- Backfill: copy tiến trình học hiện có của MỖI từ sang word_progress, gán cho đúng
-- người đang sở hữu từ đó (words.user_id) — vì hiện tại 1 từ vẫn = 1 người học, nên
-- words.user_id chính xác là chủ nhân của tiến trình học đó.
insert into word_progress (
  word_id, user_id, ease_factor, interval_days, repetitions, due_at, last_reviewed_at,
  ease_factor_rev, interval_days_rev, repetitions_rev, due_at_rev, last_reviewed_at_rev,
  quiz_correct, quiz_wrong
)
select
  id, user_id, ease_factor, interval_days, repetitions, due_at, last_reviewed_at,
  ease_factor_rev, interval_days_rev, repetitions_rev, due_at_rev, last_reviewed_at_rev,
  quiz_correct, quiz_wrong
from words
on conflict (word_id, user_id) do nothing;

-- Từ đây về sau: mỗi khi có 1 từ MỚI được tạo (thêm từng từ, thêm hàng loạt, nhập file,
-- hay sau này thêm vào bộ từ chung của nhóm), tự động tạo sẵn 1 dòng tiến trình mặc
-- định cho người tạo — đảm bảo không đường thêm từ nào quên bước này.
create or replace function handle_new_word()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into word_progress (word_id, user_id) values (new.id, new.user_id)
  on conflict (word_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_word_created on words;
create trigger on_word_created
  after insert on words
  for each row execute function handle_new_word();

-- ============================================================
-- KIỂM TRA trước khi coi là xong — 2 số dưới đây PHẢI bằng nhau (mỗi từ hiện vẫn chỉ
-- có đúng 1 người học nên phải ra đúng 1 dòng tiến trình cho mỗi từ):
--
--   select (select count(*) from words) as so_tu,
--          (select count(*) from word_progress) as so_dong_tien_trinh;
--
-- Nếu 2 số lệch nhau: ĐỪNG chạy migration-word-progress-cleanup.sql, kiểm tra lại trước.
-- ============================================================
