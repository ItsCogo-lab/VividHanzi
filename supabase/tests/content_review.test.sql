begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

select tests.create_user('u@x.vn') as u \gset
select tests.create_user('teach@x.vn', 'teacher') as t \gset
select tests.create_user('ad@x.vn', 'admin') as ad \gset
update public.profiles set display_name = 'Cô Lan' where id = :'t';
update public.profiles set display_name = '   ' where id = :'ad';

select tests.authenticate_as(:'t');
select id as cid, updated_at as ts0 from public.create_content('topic_set', 'gia-dinh', '{"name":{"vi":"a"},"description":{"vi":"b"}}', 'Nguồn') \gset
select updated_at as ts1 from public.save_content(:'cid', '{"name":{"vi":"a"},"description":{"vi":"b"}}', 'Nguồn', true, :'ts0') \gset

select tests.authenticate_as(:'ad');
select throws_ok(format($$select public.publish_content(%L, %L)$$, :'cid', :'ts0'), 'PT409', 'conflict', 'publish với updated_at cũ -> conflict');
select lives_ok(format($$select public.publish_content(%L, %L)$$, :'cid', :'ts1'), 'publish với updated_at đúng');
select is((select status from public.content where id = :'cid'), 'published', 'status published');

select tests.authenticate_as(:'t');
-- Only the users this test made: a local database may hold other staff accounts
select is((select count(*) from public.staff_names() where id in (:'t', :'ad')), 2::bigint, 'staff_names: teacher và admin');
select is((select name from public.staff_names() where id = :'t'), 'Cô Lan', 'dùng display_name');
select is((select name from public.staff_names() where id = :'ad'), 'ad@x.vn', 'tên rỗng -> email');
select is((select count(*) from public.staff_names() where id = :'u'), 0::bigint, 'không trả user thường');

select tests.authenticate_as(:'u');
select throws_ok($$select * from public.staff_names()$$, '42501', 'forbidden', 'user thường không gọi được staff_names');

select tests.clear_authentication();
select is(has_table_privilege('anon', 'public.content', 'TRUNCATE'), false, 'anon không TRUNCATE content');
select is(has_table_privilege('authenticated', 'public.content', 'TRUNCATE'), false, 'authenticated không TRUNCATE content');
select is(has_table_privilege('authenticated', 'public.profiles', 'TRUNCATE')
  or has_table_privilege('authenticated', 'public.user_data', 'TRUNCATE')
  or has_table_privilege('authenticated', 'public.content_published', 'TRUNCATE')
  or has_table_privilege('authenticated', 'public.content_revisions', 'TRUNCATE')
  or has_table_privilege('anon', 'public.profiles', 'TRUNCATE')
  or has_table_privilege('anon', 'public.user_data', 'TRUNCATE'), false, 'không TRUNCATE các bảng còn lại');
select is(has_function_privilege('anon', 'public.content_vi_ok(jsonb)', 'EXECUTE'), false, 'anon không EXECUTE content_vi_ok');

select * from finish();
rollback;
