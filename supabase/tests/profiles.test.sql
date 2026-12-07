begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

select tests.create_user('a@x.vn') as a \gset
select tests.create_user('b@x.vn') as b \gset
select tests.create_user('t@x.vn', 'teacher') as t \gset
select tests.create_user('ad@x.vn', 'admin') as ad \gset

select is((select role from public.profiles where email = 'a@x.vn'), 'user', 'người dùng mới có vai trò user');

select tests.authenticate_as(:'a');
select is((select count(*) from public.profiles), 1::bigint, 'A chỉ thấy hồ sơ của mình');
update public.profiles set role = 'admin' where id = :'a';
select tests.clear_authentication();
select is((select role from public.profiles where id = :'a'), 'user', 'tự nâng quyền không có tác dụng');

select count(*) as total from auth.users \gset
select tests.authenticate_as(:'ad');
select is((select count(*) from public.profiles), :total::bigint, 'admin thấy tất cả hồ sơ');
select ok(public.is_admin(), 'admin là admin');

select tests.authenticate_as(:'t');
select ok(public.is_teacher_or_admin(), 'teacher là teacher_or_admin');
select ok(not public.is_admin(), 'teacher không phải admin');

select tests.authenticate_anon();
select is((select count(*) from public.profiles), 0::bigint, 'anon không thấy hồ sơ');
select ok(not public.is_teacher_or_admin(), 'anon không phải teacher_or_admin');

select * from finish();
rollback;
