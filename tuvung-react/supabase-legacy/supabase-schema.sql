-- ============================================================
-- TỪ VỰNG — schema cho Supabase
-- Dán toàn bộ file này vào Supabase Dashboard > SQL Editor > Run
-- ============================================================

-- Bật extension tạo uuid (thường đã có sẵn trên Supabase)
create extension if not exists "pgcrypto";

-- --------------------------------------------------------------
-- Bảng chủ đề / bộ từ (decks)
-- --------------------------------------------------------------
create table if not exists decks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  color text default '#C9A15E',
  created_at timestamptz default now()
  -- Cột `group_id` (chủ đề của nhóm thay vì cá nhân) được thêm bên dưới, SAU khi bảng `groups`
  -- đã tồn tại — xem đoạn "Bộ từ dùng chung trong nhóm" phía dưới.
);

-- (user_id, created_at): hỗ trợ nhánh "chủ đề cá nhân" của RLS + order by created_at mà
-- DataContext.refreshAll() dùng khi tải toàn bộ chủ đề — xem migration-indexes.sql.
create index if not exists decks_user_created_idx on decks (user_id, created_at);

-- --------------------------------------------------------------
-- Bảng từ vựng — CHỈ nội dung (word/meaning/...). Tiến trình học (SRS, thống kê quiz) nằm ở
-- bảng `word_progress` riêng bên dưới — 1 dòng cho MỖI CẶP (từ, người học), để sau này nhiều
-- người có thể cùng học chung 1 từ (bộ từ dùng chung của nhóm) mà mỗi người vẫn có lịch ôn
-- riêng. Xem thêm ghi chú trong migration-word-progress.sql.
-- --------------------------------------------------------------
create table if not exists words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  deck_id uuid references decks(id) on delete set null,

  word text not null,
  meaning text not null,
  example text default '',
  ipa text default '',
  audio_url text default '',

  -- nhãn phụ tự do (VD: "khó nhớ", "thi cử"), độc lập với chủ đề chính (deck_id)
  tags text[] not null default '{}',

  created_at timestamptz default now()
);

create index if not exists words_deck_idx on words (deck_id);
create index if not exists words_tags_idx on words using gin (tags);
-- (user_id, created_at): hỗ trợ nhánh "từ cá nhân" của RLS + order by created_at desc mà
-- DataContext.refreshAll() dùng khi tải toàn bộ từ vựng — xem migration-indexes.sql.
create index if not exists words_user_created_idx on words (user_id, created_at desc);

-- --------------------------------------------------------------
-- Tiến trình học — 1 dòng cho mỗi cặp (từ, người học). SRS 2 chiều (Anh→Việt & Việt→Anh,
-- lịch ôn độc lập, hậu tố "_rev" = "reverse direction") + thống kê quiz.
-- --------------------------------------------------------------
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

  -- SRS state — chiều Việt→Anh (sản sinh / active recall)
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

-- Mỗi khi có 1 từ mới được tạo, tự động tạo sẵn 1 dòng tiến trình mặc định cho người tạo —
-- đảm bảo không đường thêm từ nào (thêm từng từ, hàng loạt, nhập file...) quên bước này.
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

-- --------------------------------------------------------------
-- Nhật ký ôn tập — 1 dòng cho mỗi lần chấm điểm 1 thẻ.
-- Dùng để tính chuỗi ngày học (streak) và biểu đồ hoạt động.
-- --------------------------------------------------------------
create table if not exists review_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  word_id uuid references words(id) on delete cascade,
  quality int not null,
  direction text not null default 'recognition', -- 'recognition' (Anh→Việt) | 'production' (Việt→Anh)
  reviewed_at timestamptz default now()
);

create index if not exists review_log_user_time_idx on review_log (user_id, reviewed_at);
-- word_id có khoá ngoại "on delete cascade" từ words — index này giúp Postgres tìm nhanh các
-- dòng cần xoá theo khi 1 từ bị xoá, thay vì quét toàn bảng. Xem migration-indexes.sql.
create index if not exists review_log_word_idx on review_log (word_id);

-- --------------------------------------------------------------
-- Cài đặt học của người dùng (VD: số từ mới/ngày) — đồng bộ qua các thiết bị,
-- thay vì lưu ở localStorage của từng trình duyệt.
-- --------------------------------------------------------------
create table if not exists user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  new_cards_per_day int not null default 20,
  updated_at timestamptz default now()
);

-- --------------------------------------------------------------
-- Câu giao tiếp — cụm từ/câu cửa miệng kèm nghĩa, trường hợp sử dụng, ví dụ minh hoạ, mức độ
-- trang trọng/thân mật. Kho lưu trữ ĐỘC LẬP với words/word_progress — không tham gia Học
-- (SRS)/Quiz/Chính tả, chỉ là "sổ tay câu giao tiếp" cá nhân để xem/tra lại. Phân loại theo
-- chủ đề bằng cách tái dùng bảng `decks` có sẵn (deck_id), không có bảng "chủ đề riêng" mới.
-- Chưa hỗ trợ chia sẻ trong Nhóm học tập (không có group_id) — mỗi người chỉ thấy câu của
-- chính mình. Xem thêm ghi chú trong migration-phrases.sql.
-- --------------------------------------------------------------
create table if not exists phrases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  deck_id uuid references decks(id) on delete set null,

  phrase text not null,
  meaning text not null,
  usage_context text default '',
  example text default '',
  formality text not null default 'neutral', -- 'formal' | 'informal' | 'neutral'

  created_at timestamptz default now(),

  constraint phrases_formality_check check (formality in ('formal', 'informal', 'neutral'))
);

create index if not exists phrases_user_created_idx on phrases (user_id, created_at desc);
create index if not exists phrases_deck_idx on phrases (deck_id);

-- --------------------------------------------------------------
-- Nhóm học tập — nhiều tập thể độc lập có thể cùng dùng chung app này.
-- 3 cấp quyền: super admin (profiles.is_super_admin, chỉ bật được bằng SQL thủ công,
-- xem cuối file) > trưởng nhóm (group_members.role='admin', tự động gán cho người tạo
-- nhóm) > thành viên (role='member', tham gia bằng mã mời).
-- --------------------------------------------------------------
-- `email` lưu lặp lại từ auth.users (client không truy vấn được bảng auth.users trực tiếp).
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  is_super_admin boolean not null default false,
  created_at timestamptz default now()
);

create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into profiles (id, email) values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

insert into profiles (id, email)
select id, email from auth.users
where id not in (select id from profiles)
on conflict (id) do nothing;

update profiles p set email = u.email
from auth.users u
where p.id = u.id and p.email is distinct from u.email;

create or replace function is_super_admin(uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select p.is_super_admin from profiles p where p.id = uid), false);
$$;

create table if not exists groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now()
);

create table if not exists group_members (
  group_id uuid references groups(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user_idx on group_members (user_id);

-- --------------------------------------------------------------
-- Bộ từ dùng chung trong nhóm (giai đoạn 3) — 1 chủ đề (`decks`) giờ là CÁ NHÂN
-- (group_id = null, như trước giờ) hoặc CỦA NHÓM (group_id trỏ tới 1 nhóm). Từ vựng vẫn gắn
-- qua deck_id như cũ — 1 từ được coi là "của nhóm" đơn giản vì đang nằm trong 1 chủ đề của
-- nhóm đó. Xem thêm ghi chú quyền hạn trong migration-shared-decks.sql.
-- --------------------------------------------------------------
alter table decks add column if not exists group_id uuid references groups(id) on delete cascade;
create index if not exists decks_group_idx on decks (group_id);

-- Hàm phụ trợ: lấy group_id của 1 chủ đề (null nếu là chủ đề cá nhân). security definer để
-- luôn đọc được `decks` bất kể RLS của người gọi.
create or replace function deck_group_id(d_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select group_id from decks where id = d_id;
$$;

create or replace function create_group(group_name text)
returns groups
language plpgsql
security definer
set search_path = public
as $$
declare
  new_group groups;
  new_code text;
  attempts int := 0;
begin
  if coalesce(trim(group_name), '') = '' then
    raise exception 'Tên nhóm không được để trống';
  end if;
  loop
    attempts := attempts + 1;
    new_code := substr(md5(random()::text || clock_timestamp()::text), 1, 8);
    begin
      insert into groups (name, invite_code, created_by)
      values (trim(group_name), new_code, auth.uid())
      returning * into new_group;
      exit;
    exception when unique_violation then
      if attempts > 10 then raise exception 'Không tạo được mã mời duy nhất, thử lại sau'; end if;
    end;
  end loop;
  insert into group_members (group_id, user_id, role) values (new_group.id, auth.uid(), 'admin');
  return new_group;
end;
$$;

create or replace function join_group(code text)
returns groups
language plpgsql
security definer
set search_path = public
as $$
declare
  target_group groups;
begin
  select * into target_group from groups where invite_code = trim(code);
  if target_group.id is null then
    raise exception 'Mã mời không đúng — kiểm tra lại với trưởng nhóm.';
  end if;
  insert into group_members (group_id, user_id, role)
  values (target_group.id, auth.uid(), 'member')
  on conflict (group_id, user_id) do nothing;
  return target_group;
end;
$$;

create or replace function regenerate_invite_code(target_group_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  new_code text;
  attempts int := 0;
  is_allowed boolean;
begin
  select
    is_super_admin()
    or exists (select 1 from group_members gm where gm.group_id = target_group_id and gm.user_id = auth.uid() and gm.role = 'admin')
  into is_allowed;
  if not is_allowed then raise exception 'Bạn không có quyền tạo lại mã mời cho nhóm này'; end if;
  loop
    attempts := attempts + 1;
    new_code := substr(md5(random()::text || clock_timestamp()::text), 1, 8);
    begin
      update groups set invite_code = new_code where id = target_group_id;
      exit;
    exception when unique_violation then
      if attempts > 10 then raise exception 'Không tạo được mã mời duy nhất, thử lại sau'; end if;
    end;
  end loop;
  return new_code;
end;
$$;

-- --------------------------------------------------------------
-- Row Level Security — mỗi người chỉ thấy / sửa dữ liệu của mình
-- --------------------------------------------------------------
alter table decks enable row level security;
alter table words enable row level security;
alter table word_progress enable row level security;
alter table review_log enable row level security;
alter table user_settings enable row level security;
alter table phrases enable row level security;
alter table profiles enable row level security;
alter table groups enable row level security;
alter table group_members enable row level security;

-- decks: chủ đề cá nhân — chỉ chủ sở hữu. Chủ đề nhóm — mọi thành viên xem được, nhưng chỉ
-- trưởng nhóm/super admin tạo/sửa/xoá (đổi tên, xoá chủ đề nhóm).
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

-- words: xem/thêm mở rộng cho thành viên nhóm (thêm được vào chủ đề nhóm đã có sẵn); sửa/xoá
-- vẫn CHỈ dành cho chủ sở hữu (từ cá nhân) hoặc trưởng nhóm/super admin (từ trong chủ đề
-- nhóm — kể cả từ do thành viên khác thêm vào).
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

drop policy if exists "word_progress_select_own" on word_progress;
drop policy if exists "word_progress_insert_own" on word_progress;
drop policy if exists "word_progress_update_own" on word_progress;
drop policy if exists "word_progress_delete_own" on word_progress;
drop policy if exists "word_progress_select_groupadmin" on word_progress;
create policy "word_progress_select_own" on word_progress for select using (auth.uid() = user_id);
create policy "word_progress_insert_own" on word_progress for insert with check (auth.uid() = user_id);
create policy "word_progress_update_own" on word_progress for update using (auth.uid() = user_id);
create policy "word_progress_delete_own" on word_progress for delete using (auth.uid() = user_id);
-- Trưởng nhóm/super admin xem được tiến trình học của thành viên, NHƯNG CHỈ với từ nằm trong
-- bộ từ dùng chung của (các) nhóm họ quản — không bao giờ thấy được tiến trình học từ vựng cá
-- nhân của bất kỳ ai (giai đoạn 4 — dashboard).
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

drop policy if exists "review_log_select_own" on review_log;
drop policy if exists "review_log_insert_own" on review_log;
drop policy if exists "review_log_delete_own" on review_log;

create policy "review_log_select_own" on review_log for select using (auth.uid() = user_id);
create policy "review_log_insert_own" on review_log for insert with check (auth.uid() = user_id);
create policy "review_log_delete_own" on review_log for delete using (auth.uid() = user_id);

drop policy if exists "user_settings_select_own" on user_settings;
drop policy if exists "user_settings_insert_own" on user_settings;
drop policy if exists "user_settings_update_own" on user_settings;

create policy "user_settings_select_own" on user_settings for select using (auth.uid() = user_id);
create policy "user_settings_insert_own" on user_settings for insert with check (auth.uid() = user_id);
create policy "user_settings_update_own" on user_settings for update using (auth.uid() = user_id);

drop policy if exists "phrases_select_own" on phrases;
drop policy if exists "phrases_insert_own" on phrases;
drop policy if exists "phrases_update_own" on phrases;
drop policy if exists "phrases_delete_own" on phrases;

create policy "phrases_select_own" on phrases for select using (auth.uid() = user_id);
create policy "phrases_insert_own" on phrases for insert with check (auth.uid() = user_id);
create policy "phrases_update_own" on phrases for update using (auth.uid() = user_id);
create policy "phrases_delete_own" on phrases for delete using (auth.uid() = user_id);

drop policy if exists "profiles_select_own_or_super" on profiles;
drop policy if exists "profiles_select_own_or_groupadmin_or_super" on profiles;
create policy "profiles_select_own_or_groupadmin_or_super" on profiles for select
  using (
    auth.uid() = id
    or is_super_admin()
    or exists (
      select 1 from group_members gm_target
      join group_members gm_admin on gm_admin.group_id = gm_target.group_id
      where gm_target.user_id = profiles.id and gm_admin.user_id = auth.uid() and gm_admin.role = 'admin'
    )
  );
-- CỐ Ý không có policy insert/update/delete cho người dùng thường — xem ghi chú cuối file.

drop policy if exists "groups_select_member_or_super" on groups;
create policy "groups_select_member_or_super" on groups for select
  using (is_super_admin() or exists (select 1 from group_members gm where gm.group_id = groups.id and gm.user_id = auth.uid()));

drop policy if exists "groups_update_admin_or_super" on groups;
create policy "groups_update_admin_or_super" on groups for update
  using (is_super_admin() or exists (select 1 from group_members gm where gm.group_id = groups.id and gm.user_id = auth.uid() and gm.role = 'admin'));

drop policy if exists "group_members_select_self_or_groupadmin_or_super" on group_members;
create policy "group_members_select_self_or_groupadmin_or_super" on group_members for select
  using (
    auth.uid() = user_id
    or is_super_admin()
    or exists (select 1 from group_members gm2 where gm2.group_id = group_members.group_id and gm2.user_id = auth.uid() and gm2.role = 'admin')
  );

drop policy if exists "group_members_delete_self_or_groupadmin_or_super" on group_members;
create policy "group_members_delete_self_or_groupadmin_or_super" on group_members for delete
  using (
    auth.uid() = user_id
    or is_super_admin()
    or exists (select 1 from group_members gm2 where gm2.group_id = group_members.group_id and gm2.user_id = auth.uid() and gm2.role = 'admin')
  );
-- CỐ Ý không có policy insert trực tiếp cho group_members — tham gia nhóm phải qua
-- hàm join_group(), tạo nhóm phải qua hàm create_group() (xem định nghĩa 2 hàm này ở trên).

-- Xong! Sau khi chạy file này, vào Authentication > Providers,
-- đảm bảo Email provider đang bật (mặc định đã bật sẵn).
--
-- Để tự phong mình làm SUPER ADMIN (không có cách nào làm việc này qua giao diện app —
-- cố ý, để không ai leo thang quyền qua lỗ hổng nào đó trong app), vào SQL Editor chạy:
--   update profiles set is_super_admin = true
--   where id = (select id from auth.users where email = 'email-cua-ban@vidu.com');
