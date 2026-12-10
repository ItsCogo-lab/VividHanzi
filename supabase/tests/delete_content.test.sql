begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

select tests.create_user('ta@x.vn', 'teacher') as ta \gset
select tests.create_user('tb@x.vn', 'teacher') as tb \gset
select tests.create_user('ad@x.vn', 'admin') as ad \gset
select tests.create_user('us@x.vn', 'user') as us \gset

select tests.authenticate_as(:'ta');
select id as c1, updated_at as t1 from public.create_content('topic_set', 'xoa-1', '{"name":{"vi":"Một"},"description":{"vi":"Mô tả"}}') \gset
select id as c2, updated_at as t2 from public.create_content('topic_set', 'xoa-2', '{"name":{"vi":"Hai"},"description":{"vi":"Mô tả"}}') \gset
select id as c3, updated_at as t3 from public.create_content('topic_set', 'xoa-3', '{"name":{"vi":"Ba"},"description":{"vi":"Mô tả"}}') \gset
select updated_at as t3s from public.save_content(:'c3', '{"name":{"vi":"Ba"},"description":{"vi":"Mô tả"}}', 'Giáo trình', true, :'t3') \gset

-- B xoá nội dung của A
select tests.authenticate_as(:'tb');
select throws_ok(format($$select public.delete_content(%L, %L)$$, :'c1', :'t1'), '42501', 'forbidden', 'B xoá nội dung của A -> forbidden');

-- người học
select tests.authenticate_as(:'us');
select throws_ok(format($$select public.delete_content(%L, %L)$$, :'c1', :'t1'), '42501', 'forbidden', 'người học -> forbidden');

-- A
select tests.authenticate_as(:'ta');
select throws_ok(format($$select public.delete_content(%L, %L)$$, :'c1', '2000-01-01'), 'PT409', 'conflict', 'updated_at cũ -> conflict');
select throws_ok(format($$select public.delete_content(%L, %L)$$, gen_random_uuid(), :'t1'), 'PT422', 'invalid_status', 'id không tồn tại');
select is((select count(*) from public.content where id = :'c1'), 1::bigint, 'nội dung vẫn còn sau các lần thất bại');
select public.delete_content(:'c1', :'t1');
select is((select count(*) from public.content where id = :'c1'), 0::bigint, 'A xoá đúng -> mất');

-- admin xoá nháp của A
select tests.authenticate_as(:'ad');
select public.delete_content(:'c2', :'t2');
select is((select count(*) from public.content where id = :'c2'), 0::bigint, 'admin xoá bản nháp của A');

-- đã xuất bản
select public.publish_content(:'c3', :'t3s');
select updated_at as t3p from public.content where id = :'c3' \gset
select throws_ok(format($$select public.delete_content(%L, %L)$$, :'c3', :'t3p'), 'PT422', 'invalid_status', 'đã xuất bản -> invalid_status');
select public.unpublish_content(:'c3');
select updated_at as t3u from public.content where id = :'c3' \gset
select throws_ok(format($$select public.delete_content(%L, %L)$$, :'c3', :'t3u'), 'PT422', 'invalid_status', 'đã gỡ xuất bản (archived) -> invalid_status');

select * from finish();
rollback;
