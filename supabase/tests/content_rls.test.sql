begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

select tests.create_user('u@x.vn') as u \gset
select tests.create_user('teach@x.vn', 'teacher') as t \gset
select tests.create_user('ad@x.vn', 'admin') as ad \gset

select tests.authenticate_as(:'t');
select id as cid, updated_at as ts from public.create_content('topic_set', 'gia-dinh', '{"name":{"vi":"a"},"description":{"vi":"b"}}', 'Nguồn') \gset
select updated_at as ts from public.save_content(:'cid', '{"name":{"vi":"a"},"description":{"vi":"b"}}', 'Nguồn', true, :'ts') \gset
select tests.authenticate_as(:'ad');
select public.publish_content(:'cid', :'ts');

select tests.authenticate_as(:'u');
select is((select count(*) from public.content), 0::bigint, 'user không thấy content');
select is((select count(*) from public.content_revisions), 0::bigint, 'user không thấy revisions');
select throws_ok($$select public.create_content('topic_set', 'x', '{}')$$, '42501', 'forbidden', 'user không tạo được');

select tests.authenticate_anon();
select is((select count(*) from public.content), 0::bigint, 'anon không thấy content');
select is((select count(*) from public.content_revisions), 0::bigint, 'anon không thấy revisions');
-- Only this test's row: a local database may hold other published content
select is((select count(*) from public.content_published where content_id = :'cid'), 1::bigint, 'anon thấy content_published');

select tests.authenticate_as(:'t');
select is((select count(*) from public.content where id = :'cid'), 1::bigint, 'teacher thấy content');
select throws_ok(format($$select public.publish_content(%L, %L)$$, :'cid', :'ts'), '42501', 'forbidden', 'teacher không publish');
select throws_ok(format($$select public.unpublish_content(%L)$$, :'cid'), '42501', 'forbidden', 'teacher không unpublish');
select throws_ok(format($$select public.request_changes(%L, 'x')$$, :'cid'), '42501', 'forbidden', 'teacher không request_changes');
select throws_ok(format($$select public.restore_revision(%L, 1, now())$$, :'cid'), '42501', 'forbidden', 'teacher không restore');
select throws_ok(format($$insert into public.content (kind, slug, draft) values ('grammar', 'abc', '{}')$$), '42501', null, 'teacher không insert trực tiếp');

select tests.authenticate_anon();
select throws_ok(format($$select public.publish_content(%L, %L)$$, :'cid', :'ts'), '42501', null, 'anon không gọi được');

select * from finish();
rollback;
