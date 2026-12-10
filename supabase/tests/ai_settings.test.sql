begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

select tests.create_user('teach@x.vn', 'teacher') as t \gset
select tests.create_user('ad@x.vn', 'admin') as ad \gset

select tests.authenticate_as(:'ad');
select is((select daily_limit from public.ai_settings), 50, 'mặc định 50 lượt');
select lives_ok($$update public.ai_settings set daily_limit = 120$$, 'admin đổi được');
select is((select daily_limit from public.ai_settings), 120, 'đổi có hiệu lực');
select throws_ok($$update public.ai_settings set daily_limit = -1$$, '23514', null, 'không âm');
select throws_ok($$delete from public.ai_settings$$, '42501', null, 'không xoá được dòng cấu hình');

select tests.authenticate_as(:'t');
select is((select count(*) from public.ai_settings), 0::bigint, 'giáo viên không đọc được');
with u as (update public.ai_settings set daily_limit = 1 returning 1)
select is((select count(*) from u), 0::bigint, 'giáo viên không sửa được');

select tests.authenticate_anon();
select throws_ok($$select * from public.ai_settings$$, '42501', null, 'anon không đọc được');

select * from finish();
rollback;
