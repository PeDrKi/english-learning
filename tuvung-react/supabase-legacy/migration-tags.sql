-- ============================================================
-- MIGRATION: thêm cột tags (nhãn phụ) vào bảng words
-- Chỉ cần chạy file này nếu bạn đã tạo project Supabase từ trước.
-- Nếu tạo project mới, chỉ cần chạy supabase-schema.sql là đủ.
-- ============================================================

alter table words add column if not exists tags text[] not null default '{}';
create index if not exists words_tags_idx on words using gin (tags);
