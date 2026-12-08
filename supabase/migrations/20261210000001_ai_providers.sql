-- Nhà cung cấp AI (khoá API nằm trong Supabase secrets; bảng chỉ lưu TÊN secret) và lượt dùng AI theo ngày.

create table public.ai_providers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  base_url text not null check (base_url ~ '^https://'),
  model text not null check (btrim(model) <> ''),
  key_secret text not null check (key_secret ~ '^AI_KEY_[A-Z0-9_]+$'),
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index ai_providers_one_active on public.ai_providers ((true)) where is_active;

alter table public.ai_providers enable row level security;
create policy ai_providers_admin on public.ai_providers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table public.ai_usage (
  user_id uuid references public.profiles on delete cascade,
  day date,
  calls int not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security; -- không policy: chỉ service role
revoke all on public.ai_usage from anon, authenticated;

create function public.set_active_ai_provider(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (select 1 from public.ai_providers where id = p_id) then
    raise exception 'not_found' using errcode = 'PT404';
  end if;
  update public.ai_providers set is_active = false where is_active;
  update public.ai_providers set is_active = true where id = p_id;
end;
$$;
revoke execute on function public.set_active_ai_provider(uuid) from public, anon;
grant execute on function public.set_active_ai_provider(uuid) to authenticated;

create function public.record_ai_call(p_user uuid)
returns int
language sql
security definer
set search_path = ''
as $$
  insert into public.ai_usage (user_id, day, calls)
  values (p_user, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set calls = public.ai_usage.calls + 1
  returning calls;
$$;

create function public.ai_calls_today(p_user uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select calls from public.ai_usage
    where user_id = p_user and day = (now() at time zone 'utc')::date), 0);
$$;
-- Trả lại một lượt đã giữ chỗ (lỗi phía mình hoặc nhà cung cấp); không bao giờ xuống dưới 0.
create function public.refund_ai_call(p_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.ai_usage set calls = greatest(calls - 1, 0)
  where user_id = p_user and day = (now() at time zone 'utc')::date;
$$;
revoke execute on function public.record_ai_call(uuid), public.ai_calls_today(uuid), public.refund_ai_call(uuid)
  from public, anon, authenticated;
grant execute on function public.record_ai_call(uuid), public.ai_calls_today(uuid), public.refund_ai_call(uuid) to service_role;
