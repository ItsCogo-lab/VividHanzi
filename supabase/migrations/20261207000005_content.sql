-- Hợp đồng đường dẫn bắt buộc có `vi` khác rỗng (sau btrim), do public.content_missing_vi kiểm tra.
-- Các kế hoạch 2-4 phải theo hợp đồng này:
--   topic_set: $.name.vi, $.description.vi
--   grammar:   $.title.vi, $.explanation.vi, và $.examples[*].translation.vi của mọi ví dụ
--              không có khoá tatoebaId
--   reading:   $.title.translation.vi, $.paragraphs[*].sentences[*].translation.vi
--
-- Mã lỗi: 42501 forbidden, PT409 conflict, PT422 invalid_status / source_not_confirmed / missing_vi.

create table public.content (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('reading', 'topic_set', 'grammar')),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  draft jsonb not null check (jsonb_typeof(draft) = 'object'),
  status text not null default 'draft'
    check (status in ('draft', 'in_review', 'changes_requested', 'published', 'archived')),
  review_note text,
  source text not null default '',
  source_confirmed boolean not null default false,
  author_id uuid references public.profiles on delete set null,
  updated_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default clock_timestamp(),
  unique (kind, slug)
);

create table public.content_published (
  content_id uuid primary key references public.content on delete cascade,
  kind text not null,
  slug text not null,
  data jsonb not null,
  version int not null,
  published_at timestamptz not null
);

create table public.content_revisions (
  id bigint generated always as identity primary key,
  content_id uuid not null references public.content on delete cascade,
  version int not null,
  data jsonb not null,
  published_by uuid references public.profiles on delete set null,
  published_at timestamptz not null,
  unique (content_id, version)
);

alter table public.content enable row level security;
alter table public.content_published enable row level security;
alter table public.content_revisions enable row level security;

create policy "Staff reads content" on public.content for select
  using (public.is_teacher_or_admin());
create policy "Staff reads revisions" on public.content_revisions for select
  using (public.is_teacher_or_admin());
create policy "Everyone reads published" on public.content_published for select
  to anon, authenticated using (true);

-- Ghi chỉ qua hàm security definer.
revoke insert, update, delete on public.content, public.content_published, public.content_revisions
  from anon, authenticated;

create or replace function public.content_vi_ok(p_value jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_typeof(p_value) = 'string' and btrim(p_value #>> '{}') <> '', false);
$$;

create or replace function public.content_missing_vi(p_kind text, p_data jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case p_kind
    when 'topic_set' then
      not (public.content_vi_ok(p_data #> '{name,vi}')
           and public.content_vi_ok(p_data #> '{description,vi}'))
    when 'grammar' then
      not (public.content_vi_ok(p_data #> '{title,vi}')
           and public.content_vi_ok(p_data #> '{explanation,vi}'))
      or exists (
        select 1
        from jsonb_array_elements(
          case when jsonb_typeof(p_data -> 'examples') = 'array'
               then p_data -> 'examples' else '[]'::jsonb end) e
        where jsonb_typeof(e) <> 'object'
           or (not (e ? 'tatoebaId') and not public.content_vi_ok(e #> '{translation,vi}')))
    when 'reading' then
      not public.content_vi_ok(p_data #> '{title,translation,vi}')
      or exists (
        select 1
        from jsonb_array_elements(
          case when jsonb_typeof(p_data -> 'paragraphs') = 'array'
               then p_data -> 'paragraphs' else '[]'::jsonb end) p,
        jsonb_array_elements(
          case when jsonb_typeof(p -> 'sentences') = 'array'
               then p -> 'sentences' else '[]'::jsonb end) s
        where not public.content_vi_ok(s #> '{translation,vi}'))
    else false
  end;
$$;

create or replace function public.create_content(
  p_kind text, p_slug text, p_draft jsonb, p_source text default '')
returns public.content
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
  insert into public.content (kind, slug, draft, source, author_id, updated_by)
  values (p_kind, p_slug, p_draft, coalesce(p_source, ''), (select auth.uid()), (select auth.uid()))
  returning * into r;
  return r;
end;
$$;

create or replace function public.save_content(
  p_id uuid, p_draft jsonb, p_source text, p_source_confirmed boolean,
  p_expected_updated_at timestamptz)
returns public.content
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
  if r.updated_at is distinct from p_expected_updated_at then
    raise exception 'conflict' using errcode = 'PT409';
  end if;
  update public.content
  set draft = p_draft,
      source = coalesce(p_source, ''),
      source_confirmed = coalesce(p_source_confirmed, false),
      status = 'draft',
      updated_at = clock_timestamp(),
      updated_by = (select auth.uid())
  where id = p_id
  returning * into r;
  return r;
end;
$$;

create or replace function public.submit_content(p_id uuid, p_expected_updated_at timestamptz)
returns public.content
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
  if r.updated_at is distinct from p_expected_updated_at then
    raise exception 'conflict' using errcode = 'PT409';
  end if;
  if r.status not in ('draft', 'changes_requested') then
    raise exception 'invalid_status' using errcode = 'PT422';
  end if;
  if not r.source_confirmed or btrim(r.source) = '' then
    raise exception 'source_not_confirmed' using errcode = 'PT422';
  end if;
  if public.content_missing_vi(r.kind, r.draft) then
    raise exception 'missing_vi' using errcode = 'PT422';
  end if;
  update public.content
  set status = 'in_review',
      review_note = null,
      updated_at = clock_timestamp(),
      updated_by = (select auth.uid())
  where id = p_id
  returning * into r;
  return r;
end;
$$;

create or replace function public.request_changes(p_id uuid, p_note text)
returns public.content
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.content;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into r from public.content where id = p_id for update;
  if not found or r.status <> 'in_review' then
    raise exception 'invalid_status' using errcode = 'PT422';
  end if;
  update public.content
  set status = 'changes_requested',
      review_note = p_note,
      updated_at = clock_timestamp(),
      updated_by = (select auth.uid())
  where id = p_id
  returning * into r;
  return r;
end;
$$;

create or replace function public.publish_content(p_id uuid)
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
  if not found or r.status not in ('draft', 'in_review', 'changes_requested') then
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

create or replace function public.unpublish_content(p_id uuid)
returns public.content
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.content;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into r from public.content where id = p_id for update;
  if not found then
    raise exception 'invalid_status' using errcode = 'PT422';
  end if;
  delete from public.content_published where content_id = p_id;
  update public.content
  set status = 'archived',
      updated_at = clock_timestamp(),
      updated_by = (select auth.uid())
  where id = p_id
  returning * into r;
  return r;
end;
$$;

create or replace function public.restore_revision(
  p_id uuid, p_version int, p_expected_updated_at timestamptz)
returns public.content
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.content;
  d jsonb;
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
  select data into d from public.content_revisions
  where content_id = p_id and version = p_version;
  if not found then
    raise exception 'invalid_status' using errcode = 'PT422';
  end if;
  update public.content
  set draft = d,
      status = 'draft',
      updated_at = clock_timestamp(),
      updated_by = (select auth.uid())
  where id = p_id
  returning * into r;
  return r;
end;
$$;

revoke execute on function
  public.create_content(text, text, jsonb, text),
  public.save_content(uuid, jsonb, text, boolean, timestamptz),
  public.submit_content(uuid, timestamptz),
  public.request_changes(uuid, text),
  public.publish_content(uuid),
  public.unpublish_content(uuid),
  public.restore_revision(uuid, int, timestamptz)
from public, anon;
grant execute on function
  public.create_content(text, text, jsonb, text),
  public.save_content(uuid, jsonb, text, boolean, timestamptz),
  public.submit_content(uuid, timestamptz),
  public.request_changes(uuid, text),
  public.publish_content(uuid),
  public.unpublish_content(uuid),
  public.restore_revision(uuid, int, timestamptz)
to authenticated;
