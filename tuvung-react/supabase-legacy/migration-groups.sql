-- ============================================================
-- MIGRATION: Nhóm học tập (nhiều tập thể độc lập dùng chung app) — GIAI ĐOẠN 1.
-- Chỉ dựng khung "nhóm / thành viên / vai trò". CHƯA đụng đến bộ từ chung hay
-- dashboard tổng quan — 2 việc đó cần tách bảng word_progress trước (giai đoạn sau).
--
-- 3 cấp quyền:
--   - super admin (profiles.is_super_admin)  — thấy/quản mọi nhóm. KHÔNG có đường
--     nào tự phong qua app — chỉ bật được bằng cách tự tay chạy SQL bên dưới.
--   - trưởng nhóm (group_members.role='admin') — tự động gán cho người tạo nhóm.
--   - thành viên (group_members.role='member') — tham gia bằng mã mời.
-- ============================================================

-- --------------------------------------------------------------
-- profiles: mở rộng thông tin mỗi tài khoản (auth.users không cho sửa RLS trực tiếp
-- được). Tự tạo 1 dòng khi có tài khoản mới, qua trigger.
-- --------------------------------------------------------------
-- `email` lưu lặp lại từ auth.users: bảng auth.users không truy vấn được qua API app
-- (client chỉ thấy schema `public`), nên nếu không lưu email ở đây thì trưởng nhóm sẽ
-- không có cách nào biết "user_id này là email nào" khi xem danh sách thành viên.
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

-- Backfill cho các tài khoản ĐÃ tồn tại từ trước khi có migration này (kể cả chạy lại
-- migration này sau khi đã chạy 1 phiên bản cũ hơn — luôn đồng bộ lại email nếu thiếu).
insert into profiles (id, email)
select id, email from auth.users
where id not in (select id from profiles)
on conflict (id) do nothing;

update profiles p set email = u.email
from auth.users u
where p.id = u.id and p.email is distinct from u.email;

-- Hàm tiện ích: kiểm tra 1 người có phải super admin không. Viết thành hàm
-- (thay vì subquery lặp lại ở mọi policy) để dùng chung + chạy với quyền của hàm
-- (security definer) nên không bị chính RLS của bảng profiles chặn khi tự tra cứu.
create or replace function is_super_admin(uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select p.is_super_admin from profiles p where p.id = uid), false);
$$;

alter table profiles enable row level security;
drop policy if exists "profiles_select_own_or_super" on profiles;
drop policy if exists "profiles_select_own_or_groupadmin_or_super" on profiles;
-- Trưởng nhóm cũng cần thấy email của những người CÙNG nhóm mà mình quản (để hiện danh
-- sách thành viên) — không chỉ thấy đúng profile của chính mình.
create policy "profiles_select_own_or_groupadmin_or_super" on profiles for select
  using (
    auth.uid() = id
    or is_super_admin()
    or exists (
      select 1 from group_members gm_target
      join group_members gm_admin on gm_admin.group_id = gm_target.group_id
      where gm_target.user_id = profiles.id
        and gm_admin.user_id = auth.uid()
        and gm_admin.role = 'admin'
    )
  );
-- CỐ Ý không có policy insert/update/delete nào cho người dùng thường — is_super_admin
-- chỉ đổi được bằng cách tự tay chạy SQL trực tiếp trên Supabase (xem hướng dẫn cuối file),
-- không có đường nào qua app để tự leo thang quyền.

-- --------------------------------------------------------------
-- groups: 1 tập thể/nhóm độc lập. Nhiều nhóm có thể cùng tồn tại trên 1 app.
-- --------------------------------------------------------------
create table if not exists groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now()
);

-- --------------------------------------------------------------
-- group_members: ai thuộc nhóm nào, vai trò gì. 1 người thuộc được nhiều nhóm.
-- --------------------------------------------------------------
create table if not exists group_members (
  group_id uuid references groups(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user_idx on group_members (user_id);

alter table groups enable row level security;
alter table group_members enable row level security;

drop policy if exists "groups_select_member_or_super" on groups;
create policy "groups_select_member_or_super" on groups for select
  using (
    is_super_admin()
    or exists (select 1 from group_members gm where gm.group_id = groups.id and gm.user_id = auth.uid())
  );

-- Đổi tên nhóm: trưởng nhóm/super admin làm trực tiếp qua .update(), không cần hàm riêng.
-- Tạo nhóm mới / đổi mã mời thì PHẢI qua hàm (create_group/regenerate_invite_code) vì
-- cần đảm bảo tính toàn vẹn (VD: nhóm mới tạo luôn có đúng 1 trưởng nhóm ngay từ đầu).
drop policy if exists "groups_update_admin_or_super" on groups;
create policy "groups_update_admin_or_super" on groups for update
  using (
    is_super_admin()
    or exists (select 1 from group_members gm where gm.group_id = groups.id and gm.user_id = auth.uid() and gm.role = 'admin')
  );

drop policy if exists "group_members_select_self_or_groupadmin_or_super" on group_members;
create policy "group_members_select_self_or_groupadmin_or_super" on group_members for select
  using (
    auth.uid() = user_id
    or is_super_admin()
    or exists (
      select 1 from group_members gm2
      where gm2.group_id = group_members.group_id and gm2.user_id = auth.uid() and gm2.role = 'admin'
    )
  );

-- Rời nhóm (tự xoá mình) hoặc trưởng nhóm/super admin mời ai đó ra khỏi nhóm.
-- Lưu ý: nếu trưởng nhóm rời nhóm mà không đổi vai trò cho ai khác trước, nhóm sẽ tạm
-- thời không có trưởng nhóm nào — chấp nhận được ở giai đoạn 1 này, xử lý sau nếu cần.
drop policy if exists "group_members_delete_self_or_groupadmin_or_super" on group_members;
create policy "group_members_delete_self_or_groupadmin_or_super" on group_members for delete
  using (
    auth.uid() = user_id
    or is_super_admin()
    or exists (
      select 1 from group_members gm2
      where gm2.group_id = group_members.group_id and gm2.user_id = auth.uid() and gm2.role = 'admin'
    )
  );
-- CỐ Ý không có policy insert trực tiếp — tham gia nhóm PHẢI qua hàm join_group() để
-- không ai tự thêm mình vào 1 nhóm với vai trò 'admin' được.

-- --------------------------------------------------------------
-- Hàm tạo nhóm: tạo dòng trong `groups` + tự động gán người gọi làm trưởng nhóm,
-- trong CÙNG 1 giao dịch — không thể có nhóm tồn tại mà không ai quản lý.
-- --------------------------------------------------------------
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
      if attempts > 10 then
        raise exception 'Không tạo được mã mời duy nhất, thử lại sau';
      end if;
    end;
  end loop;

  insert into group_members (group_id, user_id, role)
  values (new_group.id, auth.uid(), 'admin');

  return new_group;
end;
$$;

-- --------------------------------------------------------------
-- Hàm tham gia nhóm bằng mã mời — luôn gán vai trò 'member', không thể tự phong admin.
-- --------------------------------------------------------------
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

-- --------------------------------------------------------------
-- Hàm tạo lại mã mời — dùng khi muốn thu hồi mã cũ (VD: lỡ chia sẻ nhầm chỗ công khai).
-- Chỉ trưởng nhóm của ĐÚNG nhóm đó hoặc super admin mới gọi được.
-- --------------------------------------------------------------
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
    or exists (
      select 1 from group_members gm
      where gm.group_id = target_group_id and gm.user_id = auth.uid() and gm.role = 'admin'
    )
  into is_allowed;

  if not is_allowed then
    raise exception 'Bạn không có quyền tạo lại mã mời cho nhóm này';
  end if;

  loop
    attempts := attempts + 1;
    new_code := substr(md5(random()::text || clock_timestamp()::text), 1, 8);
    begin
      update groups set invite_code = new_code where id = target_group_id;
      exit;
    exception when unique_violation then
      if attempts > 10 then
        raise exception 'Không tạo được mã mời duy nhất, thử lại sau';
      end if;
    end;
  end loop;

  return new_code;
end;
$$;

-- ============================================================
-- SAU KHI chạy xong file này: để tự phong mình làm super admin (không có cách nào
-- làm việc này qua giao diện app — đây là lựa chọn cố ý, xem README), vào Supabase
-- Dashboard > SQL Editor, chạy:
--
--   update profiles set is_super_admin = true
--   where id = (select id from auth.users where email = 'email-cua-ban@vidu.com');
-- ============================================================
