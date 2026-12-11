-- ============================================================
-- MIGRATION: bộ từ dùng chung trong nhóm — GIAI ĐOẠN 3 trong lộ trình "Nhóm học tập".
--
-- Thêm cột `group_id` cho `decks`: 1 chủ đề giờ là CÁ NHÂN (group_id = null, như trước giờ)
-- hoặc CỦA NHÓM (group_id trỏ tới 1 nhóm cụ thể) — không phải cả 2 cùng lúc. Từ vựng vẫn gắn
-- qua deck_id như cũ; 1 từ được coi là "của nhóm" đơn giản vì đang nằm trong 1 chủ đề của
-- nhóm đó — không cần thêm cột group_id riêng cho `words`.
--
-- QUYỀN HẠN (thực thi bằng RLS ở Postgres, không phải chỉ ở giao diện app):
--   - Xem chủ đề + từ của nhóm: mọi thành viên trong nhóm.
--   - Tạo CHỦ ĐỀ MỚI trong 1 nhóm: chỉ trưởng nhóm / super admin.
--   - Thêm TỪ vào 1 chủ đề nhóm ĐÃ CÓ SẴN: mọi thành viên trong nhóm đó.
--   - Sửa/xoá 1 từ trong chủ đề nhóm (kể cả từ do thành viên khác thêm), đổi tên/xoá cả
--     chủ đề nhóm: chỉ trưởng nhóm / super admin.
--   - Chủ đề & từ CÁ NHÂN (group_id = null): hoàn toàn như trước giờ, không đổi gì.
--
-- `word_progress` (đã tách ra ở migration-word-progress.sql) KHÔNG cần đổi gì — mỗi người học
-- tự có dòng tiến trình riêng cho 1 từ chung, tạo ra ngay lần đầu họ chấm điểm/quiz từ đó
-- (upsert trong updateWord() ở DataContext.jsx đã lo việc này).
--
-- Migration này KHÔNG xoá/đổi dữ liệu cũ — chỉ thêm 1 cột (mặc định null = vẫn là chủ đề cá
-- nhân như cũ) và thay policy RLS. An toàn để chạy bất cứ lúc nào, không cần bước dọn dẹp
-- riêng như migration-word-progress.sql.
-- ============================================================

alter table decks add column if not exists group_id uuid references groups(id) on delete cascade;
create index if not exists decks_group_idx on decks (group_id);

-- Hàm phụ trợ: lấy group_id của 1 chủ đề (null nếu là chủ đề cá nhân, hoặc deck_id không có).
-- security definer để LUÔN đọc được `decks` bất kể RLS của người gọi (tránh trường hợp policy
-- gọi hàm này bị "mù" vì chính RLS của bảng decks lọc mất dòng cần xem group_id).
create or replace function deck_group_id(d_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select group_id from decks where id = d_id;
$$;

-- --------------------------------------------------------------
-- decks — thay hẳn 4 policy cũ (chỉ check auth.uid()=user_id, chưa biết khái niệm "chủ đề
-- nhóm") bằng 5 policy mới bên dưới.
-- --------------------------------------------------------------
drop policy if exists "decks_select_own" on decks;
drop policy if exists "decks_insert_own" on decks;
drop policy if exists "decks_update_own" on decks;
drop policy if exists "decks_delete_own" on decks;
drop policy if exists "decks_select_own_or_groupmember" on decks;
drop policy if exists "decks_insert_own_personal" on decks;
drop policy if exists "decks_insert_group_admin" on decks;
drop policy if exists "decks_update_own_or_groupadmin" on decks;
drop policy if exists "decks_delete_own_or_groupadmin" on decks;

create policy "decks_select_own_or_groupmember" on decks for select
  using (
    (group_id is null and auth.uid() = user_id)
    or is_super_admin()
    or (group_id is not null and exists (select 1 from group_members gm where gm.group_id = decks.group_id and gm.user_id = auth.uid()))
  );

create policy "decks_insert_own_personal" on decks for insert
  with check (group_id is null and auth.uid() = user_id);

create policy "decks_insert_group_admin" on decks for insert
  with check (
    group_id is not null and auth.uid() = user_id
    and (is_super_admin() or exists (select 1 from group_members gm where gm.group_id = decks.group_id and gm.user_id = auth.uid() and gm.role = 'admin'))
  );

create policy "decks_update_own_or_groupadmin" on decks for update
  using (
    (group_id is null and auth.uid() = user_id)
    or is_super_admin()
    or (group_id is not null and exists (select 1 from group_members gm where gm.group_id = decks.group_id and gm.user_id = auth.uid() and gm.role = 'admin'))
  );

create policy "decks_delete_own_or_groupadmin" on decks for delete
  using (
    (group_id is null and auth.uid() = user_id)
    or is_super_admin()
    or (group_id is not null and exists (select 1 from group_members gm where gm.group_id = decks.group_id and gm.user_id = auth.uid() and gm.role = 'admin'))
  );

-- --------------------------------------------------------------
-- words — xem/thêm mở rộng cho thành viên nhóm; sửa/xoá CHỈ dành cho chủ sở hữu (từ cá nhân)
-- hoặc trưởng nhóm/super admin (từ trong chủ đề nhóm — kể cả từ do thành viên khác thêm vào).
-- --------------------------------------------------------------
drop policy if exists "words_select_own" on words;
drop policy if exists "words_insert_own" on words;
drop policy if exists "words_update_own" on words;
drop policy if exists "words_delete_own" on words;
drop policy if exists "words_select_own_or_groupmember" on words;
drop policy if exists "words_insert_own_or_groupmember" on words;
drop policy if exists "words_update_own_or_groupadmin" on words;
drop policy if exists "words_delete_own_or_groupadmin" on words;

create policy "words_select_own_or_groupmember" on words for select
  using (
    auth.uid() = user_id
    or is_super_admin()
    or (deck_id is not null and deck_group_id(deck_id) is not null
        and exists (select 1 from group_members gm where gm.group_id = deck_group_id(deck_id) and gm.user_id = auth.uid()))
  );

-- Kèm kiểm tra deck_id thật sự thuộc về mình (chủ đề cá nhân) hoặc thuộc 1 nhóm mình có
-- trong đó — chặt hơn policy words_insert_own cũ (vốn chỉ check auth.uid()=user_id, không hề
-- xác minh deck_id có thật sự là của người thêm hay không).
create policy "words_insert_own_or_groupmember" on words for insert
  with check (
    auth.uid() = user_id
    and (
      deck_id is null
      or exists (select 1 from decks d where d.id = words.deck_id and d.group_id is null and d.user_id = auth.uid())
      or is_super_admin()
      or exists (select 1 from decks d join group_members gm on gm.group_id = d.group_id where d.id = words.deck_id and gm.user_id = auth.uid())
    )
  );

create policy "words_update_own_or_groupadmin" on words for update
  using (
    (auth.uid() = user_id and (deck_id is null or deck_group_id(deck_id) is null))
    or is_super_admin()
    or (deck_id is not null and deck_group_id(deck_id) is not null
        and exists (select 1 from group_members gm where gm.group_id = deck_group_id(deck_id) and gm.user_id = auth.uid() and gm.role = 'admin'))
  );

create policy "words_delete_own_or_groupadmin" on words for delete
  using (
    (auth.uid() = user_id and (deck_id is null or deck_group_id(deck_id) is null))
    or is_super_admin()
    or (deck_id is not null and deck_group_id(deck_id) is not null
        and exists (select 1 from group_members gm where gm.group_id = deck_group_id(deck_id) and gm.user_id = auth.uid() and gm.role = 'admin'))
  );

-- Xong! Không cần bước dọn dẹp/backfill nào thêm. Người dùng cũ (chưa vào nhóm nào) sẽ không
-- thấy khác biệt gì — mọi chủ đề/từ hiện có vẫn là "cá nhân" (group_id = null) như trước.
