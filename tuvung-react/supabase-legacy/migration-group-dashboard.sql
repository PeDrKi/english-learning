-- ============================================================
-- MIGRATION: dashboard tổng quan tiến độ cho trưởng nhóm — GIAI ĐOẠN 4 (cuối) trong lộ trình
-- "Nhóm học tập".
--
-- Cho tới giờ, `word_progress` (tiến trình học SRS + quiz của từng người) CHỈ chính người đó
-- tự thấy được — kể cả trưởng nhóm cũng không xem được tiến trình của thành viên. Giai đoạn
-- này mở thêm 1 lỗ hổng CÓ CHỦ ĐÍCH, PHẠM VI HẸP: trưởng nhóm (và super admin) được xem tiến
-- trình học của thành viên, NHƯNG CHỈ với những từ nằm trong bộ từ DÙNG CHUNG của (các) nhóm
-- họ quản — không bao giờ thấy được tiến trình học từ vựng CÁ NHÂN của bất kỳ ai, kể cả
-- thành viên nhóm mình.
--
-- Không thêm/đổi cột nào — chỉ thêm 1 policy SELECT mới cho word_progress. An toàn để chạy
-- bất cứ lúc nào, không cần backfill gì.
-- ============================================================

drop policy if exists "word_progress_select_groupadmin" on word_progress;
create policy "word_progress_select_groupadmin" on word_progress for select
  using (
    is_super_admin()
    or exists (
      select 1 from words w
      where w.id = word_progress.word_id
        and w.deck_id is not null
        and deck_group_id(w.deck_id) is not null
        and exists (
          select 1 from group_members gm
          where gm.group_id = deck_group_id(w.deck_id)
            and gm.user_id = auth.uid()
            and gm.role = 'admin'
        )
    )
  );

-- Xong! Không cần bước dọn dẹp nào thêm.
