-- ============================================================
-- MIGRATION: thêm bảng user_settings (đồng bộ cài đặt học qua các thiết bị)
-- Chỉ cần chạy file này nếu bạn đã tạo project Supabase từ trước
-- (đã có bảng decks/words rồi). Nếu tạo project mới, chỉ cần chạy
-- supabase-schema.sql là đủ, không cần chạy file này.
--
-- Trước đây "số từ mới/ngày" lưu ở localStorage của trình duyệt (mỗi thiết bị
-- 1 giá trị riêng, không đồng bộ). Từ giờ lưu qua Supabase như mọi dữ liệu khác.
-- ============================================================

create table if not exists user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  new_cards_per_day int not null default 20,
  updated_at timestamptz default now()
);

alter table user_settings enable row level security;

drop policy if exists "user_settings_select_own" on user_settings;
drop policy if exists "user_settings_insert_own" on user_settings;
drop policy if exists "user_settings_update_own" on user_settings;

create policy "user_settings_select_own" on user_settings for select using (auth.uid() = user_id);
create policy "user_settings_insert_own" on user_settings for insert with check (auth.uid() = user_id);
create policy "user_settings_update_own" on user_settings for update using (auth.uid() = user_id);
