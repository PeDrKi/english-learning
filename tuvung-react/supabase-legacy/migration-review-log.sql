-- ============================================================
-- MIGRATION: thêm bảng review_log (nhật ký ôn tập) cho tính năng Thống kê
-- Chỉ cần chạy file này nếu bạn đã tạo project Supabase từ trước
-- (đã có bảng decks/words rồi). Nếu tạo project mới, chỉ cần chạy
-- supabase-schema.sql là đủ, không cần chạy file này.
-- ============================================================

create table if not exists review_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  word_id uuid references words(id) on delete cascade,
  quality int not null,
  reviewed_at timestamptz default now()
);

create index if not exists review_log_user_time_idx on review_log (user_id, reviewed_at);

alter table review_log enable row level security;

drop policy if exists "review_log_select_own" on review_log;
drop policy if exists "review_log_insert_own" on review_log;
drop policy if exists "review_log_delete_own" on review_log;

create policy "review_log_select_own" on review_log for select using (auth.uid() = user_id);
create policy "review_log_insert_own" on review_log for insert with check (auth.uid() = user_id);
create policy "review_log_delete_own" on review_log for delete using (auth.uid() = user_id);
