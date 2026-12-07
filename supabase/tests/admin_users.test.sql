begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

select tests.create_user('u@x.vn') as u \gset
select tests.create_user('v@x.vn') as v \gset
select tests.create_user('teach@x.vn', 'teacher') as t \gset
select tests.create_user('ad@x.vn', 'admin') as ad \gset

insert into public.user_data (user_id, data, updated_at)
values (:'u', '{}'::jsonb, '2026-01-02 03:04:05+00');

select count(*) as total from auth.users \gset

select tests.authenticate_as(:'ad');
select is((select count(*) from public.admin_list_users()), :total::bigint, 'admin liệt kê đủ người dùng');
select results_eq(
  $$select email from public.admin_list_users('teach')$$,
  $$values ('teach@x.vn'::text)$$,
  'tìm kiếm theo email');
select is(
  (select last_synced_at from public.admin_list_users('u@x.vn')),
  '2026-01-02 03:04:05+00'::timestamptz,
  'last_synced_at khớp user_data.updated_at');
select is(
  (select last_synced_at from public.admin_list_users('v@x.vn')),
  null::timestamptz,
  'last_synced_at null khi chưa đồng bộ');

select public.admin_set_role(:'u', 'teacher');
select is((select role from public.profiles where id = :'u'), 'teacher', 'admin đổi vai trò thành công');
select throws_ok(format($$select public.admin_set_role(%L, 'user')$$, :'ad'),
  'PT422', 'cannot_change_own_role', 'không tự đổi vai trò');
select throws_ok(format($$select public.admin_set_role(%L, 'boss')$$, :'v'),
  'PT422', 'invalid_role', 'vai trò không hợp lệ');
select is((select count(*) from public.user_data where user_id = :'u'), 1::bigint, 'admin đọc được user_data');

select tests.authenticate_as(:'t');
select throws_ok($$select * from public.admin_list_users()$$, '42501', 'forbidden', 'teacher không liệt kê được');
select throws_ok(format($$select public.admin_set_role(%L, 'admin')$$, :'v'),
  '42501', 'forbidden', 'teacher không đổi được vai trò');
select is((select count(*) from public.user_data where user_id = :'u'), 0::bigint, 'teacher không đọc được user_data');

select tests.authenticate_anon();
select throws_ok($$select * from public.admin_list_users()$$, '42501', null, 'anon không gọi được');

select * from finish();
rollback;
