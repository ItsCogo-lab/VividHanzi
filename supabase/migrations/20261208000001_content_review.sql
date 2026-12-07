-- Khoá publish chống sửa đồng thời, danh sách tên nhân sự, siết quyền.

drop function public.publish_content(uuid);

create or replace function public.publish_content(p_id uuid, p_expected_updated_at timestamptz)
returns public.content
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.content;
  v int;
  now_ts timestamptz := clock_timestamp();
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into r from public.content where id = p_id for update;
  if not found then
    raise exception 'invalid_status' using errcode = 'PT422';
  end if;
  if r.updated_at is distinct from p_expected_updated_at then
    raise exception 'conflict' using errcode = 'PT409';
  end if;
  if r.status not in ('draft', 'in_review', 'changes_requested') then
    raise exception 'invalid_status' using errcode = 'PT422';
  end if;
  if not r.source_confirmed or btrim(r.source) = '' then
    raise exception 'source_not_confirmed' using errcode = 'PT422';
  end if;
  if public.content_missing_vi(r.kind, r.draft) then
    raise exception 'missing_vi' using errcode = 'PT422';
  end if;
  select coalesce(max(version), 0) + 1 into v
  from public.content_revisions where content_id = p_id;
  insert into public.content_published (content_id, kind, slug, data, version, published_at)
  values (p_id, r.kind, r.slug, r.draft, v, now_ts)
  on conflict (content_id) do update
  set kind = excluded.kind, slug = excluded.slug, data = excluded.data,
      version = excluded.version, published_at = excluded.published_at;
  insert into public.content_revisions (content_id, version, data, published_by, published_at)
  values (p_id, v, r.draft, (select auth.uid()), now_ts);
  update public.content
  set status = 'published',
      review_note = null,
      updated_at = clock_timestamp(),
      updated_by = (select auth.uid())
  where id = p_id
  returning * into r;
  return r;
end;
$$;

create or replace function public.staff_names()
returns table (id uuid, name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_teacher_or_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select p.id, coalesce(nullif(btrim(p.display_name), ''), p.email)
  from public.profiles p
  where p.role in ('teacher', 'admin');
end;
$$;

revoke execute on function public.publish_content(uuid, timestamptz), public.staff_names()
from public, anon;
grant execute on function public.publish_content(uuid, timestamptz), public.staff_names()
to authenticated;

revoke truncate on public.content, public.content_published, public.content_revisions,
  public.profiles, public.user_data from anon, authenticated;
revoke execute on function public.content_vi_ok(jsonb) from public, anon;
