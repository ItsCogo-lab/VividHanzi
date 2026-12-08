begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

select tests.create_user('u@x.vn') as u \gset
select tests.create_user('teach@x.vn', 'teacher') as t \gset
select tests.create_user('ad@x.vn', 'admin') as ad \gset
select tests.create_user('p@x.vn') as p \gset

select tests.authenticate_as(:'ad');
select lives_ok($$insert into public.ai_providers (name, base_url, model, key_secret)
  values ('A', 'https://a.example/v1', 'm', 'AI_KEY_A')$$, 'admin thêm được');
select lives_ok($$update public.ai_providers set model = 'm2' where name = 'A'$$, 'admin sửa được');
select is((select model from public.ai_providers where name = 'A'), 'm2', 'sửa có hiệu lực');
select throws_ok($$insert into public.ai_providers (name, base_url, model, key_secret)
  values ('B', 'https://b.example', 'm', 'SUPABASE_SERVICE_ROLE_KEY')$$, '23514', null, 'key_secret sai định dạng');
select throws_ok($$insert into public.ai_providers (name, base_url, model, key_secret)
  values ('B', 'http://x', 'm', 'AI_KEY_B')$$, '23514', null, 'base_url phải là https');
select lives_ok($$insert into public.ai_providers (name, base_url, model, key_secret, is_active)
  values ('B', 'https://b.example', 'm', 'AI_KEY_B', true)$$, 'thêm dòng active');
select throws_ok($$insert into public.ai_providers (name, base_url, model, key_secret, is_active)
  values ('C', 'https://c.example', 'm', 'AI_KEY_C', true)$$, '23505', null, 'chỉ một dòng active');
select public.set_active_ai_provider((select id from public.ai_providers where name = 'A'));
select is((select name from public.ai_providers where is_active), 'A', 'set_active đổi cờ');
select throws_ok($$select public.set_active_ai_provider(gen_random_uuid())$$, 'PT404', 'not_found', 'id không tồn tại');
select lives_ok($$delete from public.ai_providers where name = 'B'$$, 'admin xoá được');
select id as aid from public.ai_providers where name = 'A' \gset

select tests.authenticate_as(:'t');
select is((select count(*) from public.ai_providers), 0::bigint, 'teacher không đọc được');
select throws_ok(format($$select public.set_active_ai_provider(%L)$$, :'aid'),
  '42501', 'forbidden', 'teacher không đổi active');
select throws_ok($$select public.record_ai_call(gen_random_uuid())$$, '42501', null, 'authenticated không gọi record_ai_call');
select throws_ok($$select public.ai_calls_today(gen_random_uuid())$$, '42501', null, 'authenticated không gọi ai_calls_today');
select throws_ok($$select public.refund_ai_call(gen_random_uuid())$$, '42501', null, 'authenticated không gọi refund_ai_call');
select throws_ok($$select * from public.ai_usage$$, '42501', null, 'authenticated không đọc ai_usage');
select throws_ok($$insert into public.ai_usage (user_id, day) values (gen_random_uuid(), current_date)$$, '42501', null, 'authenticated không ghi ai_usage');

select tests.authenticate_as(:'p');
select is((select count(*) from public.ai_providers), 0::bigint, 'user thường không đọc được');

select tests.authenticate_anon();
select throws_ok($$select * from public.ai_usage$$, '42501', null, 'anon không đọc ai_usage');

select tests.clear_authentication();
set local role service_role;
select public.record_ai_call(:'u');
select is(public.record_ai_call(:'u'), 2, 'record_ai_call hai lần -> 2');
select is(public.ai_calls_today(:'u'), 2, 'ai_calls_today -> 2');
select public.refund_ai_call(:'u');
select is(public.ai_calls_today(:'u'), 1, 'refund một lần -> 1');
select public.refund_ai_call(:'u');
select public.refund_ai_call(:'u');
select is(public.ai_calls_today(:'u'), 0, 'refund tại 0 vẫn là 0');
reset role;

select * from finish();
rollback;
