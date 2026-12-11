-- ============================================================
-- MIGRATION: thêm bảng phrases (tab "Câu giao tiếp" — lưu cụm từ/câu cửa miệng
-- kèm nghĩa, trường hợp sử dụng, ví dụ minh hoạ, mức độ trang trọng/thân mật,
-- phân loại theo chủ đề bằng cách tái dùng bảng `decks` đã có sẵn).
-- Chỉ cần chạy file này nếu bạn đã tạo project Supabase từ trước (đã có bảng
-- decks/words rồi). Nếu tạo project mới, chỉ cần chạy supabase-schema.sql là đủ,
-- không cần chạy file này.
--
-- Đây là 1 kho lưu trữ ĐỘC LẬP với words/word_progress — không tham gia Học
-- (SRS)/Quiz/Chính tả, không có bảng tiến trình học riêng, chỉ là "sổ tay câu
-- giao tiếp" cá nhân để xem/tra lại. Chưa hỗ trợ chia sẻ trong Nhóm học tập
-- (không có group_id) — mỗi người chỉ thấy câu của chính mình.
-- ============================================================

create table if not exists phrases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  deck_id uuid references decks(id) on delete set null, -- phân loại theo chủ đề — tái dùng bảng decks có sẵn

  phrase text not null, -- câu / cụm từ tiếng Anh (câu cửa miệng, câu giao tiếp)
  meaning text not null, -- nghĩa tiếng Việt
  usage_context text default '', -- trường hợp sử dụng: khi nào, với ai, trong tình huống nào thì dùng câu này
  example text default '', -- 1 câu ví dụ minh hoạ (tách riêng khỏi "trường hợp sử dụng" — usage_context giải
                            -- thích BỐI CẢNH dùng, example minh hoạ 1 CÂU THẬT có dùng cụm từ đó)
  formality text not null default 'neutral', -- 'formal' | 'informal' | 'neutral'

  created_at timestamptz default now(),

  constraint phrases_formality_check check (formality in ('formal', 'informal', 'neutral'))
);

-- (user_id, created_at): hỗ trợ RLS + order by created_at desc mà PhrasesContext dùng khi tải
-- toàn bộ câu giao tiếp, cùng quy ước với words_user_created_idx/decks_user_created_idx.
create index if not exists phrases_user_created_idx on phrases (user_id, created_at desc);
create index if not exists phrases_deck_idx on phrases (deck_id);

alter table phrases enable row level security;

drop policy if exists "phrases_select_own" on phrases;
drop policy if exists "phrases_insert_own" on phrases;
drop policy if exists "phrases_update_own" on phrases;
drop policy if exists "phrases_delete_own" on phrases;

create policy "phrases_select_own" on phrases for select using (auth.uid() = user_id);
create policy "phrases_insert_own" on phrases for insert with check (auth.uid() = user_id);
create policy "phrases_update_own" on phrases for update using (auth.uid() = user_id);
create policy "phrases_delete_own" on phrases for delete using (auth.uid() = user_id);
