-- Xoá nội dung chưa từng xuất bản (chưa có bản đã xuất bản hay lịch sử phiên bản).

create or replace function public.delete_content(p_id uuid, p_expected_updated_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.content;
begin
  if not public.is_teacher_or_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into r from public.content where id = p_id for update;
  if not found then
    raise exception 'invalid_status' using errcode = 'PT422';
  end if;
  if not public.is_admin() and r.author_id is distinct from (select auth.uid()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if r.updated_at is distinct from p_expected_updated_at then
    raise exception 'conflict' using errcode = 'PT409';
  end if;
  if exists (select 1 from public.content_published where content_id = p_id)
     or exists (select 1 from public.content_revisions where content_id = p_id) then
    raise exception 'invalid_status' using errcode = 'PT422';
  end if;
  delete from public.content where id = p_id;
end;
$$;

revoke execute on function public.delete_content(uuid, timestamptz) from public, anon;
grant execute on function public.delete_content(uuid, timestamptz) to authenticated;
