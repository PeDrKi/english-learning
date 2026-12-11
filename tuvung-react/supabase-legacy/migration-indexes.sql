-- ============================================================
-- TỪ VỰNG — bổ sung index còn thiếu (dọn dẹp kiến trúc)
-- Không đổi dữ liệu, không đổi RLS/logic — chỉ thêm index để truy vấn nhanh hơn khi số người
-- dùng tăng lên (~100 người). An toàn để chạy bất cứ lúc nào, kể cả trên project đang chạy
-- thật — `create index if not exists` không làm gì nếu index đã tồn tại.
-- ============================================================

-- decks: mỗi lần tải app đều chạy `select * from decks order by created_at` — RLS lọc chủ đề
-- cá nhân bằng `user_id = auth.uid()` (xem supabase-schema.sql). Trước đây bảng này chỉ có
-- index trên group_id (từ migration-shared-decks.sql), chưa có gì hỗ trợ nhánh cá nhân — thêm
-- index (user_id, created_at) để vừa lọc vừa sắp xếp được bằng index, không cần quét toàn bảng.
create index if not exists decks_user_created_idx on decks (user_id, created_at);

-- words: tương tự decks — mỗi lần tải app chạy `select * from words order by created_at desc`,
-- RLS lọc từ cá nhân bằng `user_id = auth.uid()`. Bảng này trước đây chỉ có index trên deck_id
-- và tags, chưa có gì hỗ trợ nhánh cá nhân (nhánh đông nhất, vì phần lớn từ vẫn là cá nhân).
create index if not exists words_user_created_idx on words (user_id, created_at desc);

-- review_log: word_id có khoá ngoại "on delete cascade" từ words, nhưng chưa có index — khi
-- xoá 1 từ, Postgres phải quét toàn bộ review_log để tìm các dòng liên quan nếu không có index
-- này. Ảnh hưởng ngày càng rõ khi review_log phình to theo thời gian dùng app.
create index if not exists review_log_word_idx on review_log (word_id);
