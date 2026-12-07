create or replace function public.admin_list_users(p_search text default null)
returns table (
  id uuid,
  email text,
  display_name text,
  role text,
  created_at timestamptz,
  last_synced_at timestamptz,
  banned_until timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select p.id, p.email::text, p.display_name::text, p.role, p.created_at,
         d.updated_at, u.banned_until
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.user_data d on d.user_id = p.id
  where coalesce(p_search, '') = ''
     or p.email ilike '%' || p_search || '%'
     or p.display_name ilike '%' || p_search || '%'
  order by p.created_at desc
  limit 500;
end;
$$;

create or replace function public.admin_set_role(p_user uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user = (select auth.uid()) then
    raise exception 'cannot_change_own_role' using errcode = 'PT422';
  end if;
  if p_role is null or p_role not in ('user', 'teacher', 'admin') then
    raise exception 'invalid_role' using errcode = 'PT422';
  end if;
  update public.profiles set role = p_role where id = p_user;
end;
$$;

create policy "Admin reads all data" on public.user_data for select
  using (public.is_admin());

revoke execute on function public.admin_list_users(text), public.admin_set_role(uuid, text) from public, anon;
grant execute on function public.admin_list_users(text), public.admin_set_role(uuid, text) to authenticated;
