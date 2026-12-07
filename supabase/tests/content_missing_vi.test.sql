begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

-- topic_set
select is(public.content_missing_vi('topic_set', '{"name":{"vi":"Gia đình"},"description":{"vi":"Từ về gia đình"}}'), false, 'topic_set đủ');
select is(public.content_missing_vi('topic_set', '{"name":{},"description":{"vi":"x"}}'), true, 'topic_set thiếu name.vi');
select is(public.content_missing_vi('topic_set', '{"name":{"vi":"  "},"description":{"vi":"x"}}'), true, 'topic_set name.vi rỗng');
select is(public.content_missing_vi('topic_set', '{"name":{"vi":"x"}}'), true, 'topic_set thiếu description.vi');
select is(public.content_missing_vi('topic_set', '{"name":{"vi":"x"},"description":{"vi":""}}'), true, 'topic_set description.vi rỗng');

-- grammar
select is(public.content_missing_vi('grammar', '{"title":{"vi":"t"},"explanation":{"vi":"e"},"examples":[{"translation":{"vi":"a"}},{"translation":{"vi":"b"}}]}'), false, 'grammar đủ');
select is(public.content_missing_vi('grammar', '{"explanation":{"vi":"e"},"examples":[]}'), true, 'grammar thiếu title.vi');
select is(public.content_missing_vi('grammar', '{"title":{"vi":"t"},"examples":[]}'), true, 'grammar thiếu explanation.vi');
select is(public.content_missing_vi('grammar', '{"title":{"vi":"t"},"explanation":{"vi":"e"},"examples":[{"translation":{"vi":"a"}},{"translation":{}}]}'), true, 'grammar ví dụ thiếu translation.vi');
select is(public.content_missing_vi('grammar', '{"title":{"vi":"t"},"explanation":{"vi":"e"},"examples":[{"translation":{"vi":" "}}]}'), true, 'grammar ví dụ translation.vi rỗng');
select is(public.content_missing_vi('grammar', '{"title":{"vi":"t"},"explanation":{"vi":"e"},"examples":[{"tatoebaId":12,"translation":{}},{"tatoebaId":13}]}'), false, 'grammar ví dụ tatoebaId không cần vi');
select is(public.content_missing_vi('grammar', '{"title":{"vi":"t"},"explanation":{"vi":"e"}}'), false, 'grammar không có examples');

-- reading
select is(public.content_missing_vi('reading', '{"title":{"translation":{"vi":"T"}},"paragraphs":[{"sentences":[{"translation":{"vi":"a"}},{"translation":{"vi":"b"}}]},{"sentences":[{"translation":{"vi":"c"}}]}]}'), false, 'reading đủ');
select is(public.content_missing_vi('reading', '{"title":{"translation":{}},"paragraphs":[]}'), true, 'reading thiếu title.translation.vi');
select is(public.content_missing_vi('reading', '{"title":{"translation":{"vi":"T"}},"paragraphs":[{"sentences":[{"translation":{"vi":"a"}},{"translation":{}}]}]}'), true, 'reading câu thiếu vi');
select is(public.content_missing_vi('reading', '{"title":{"translation":{"vi":"T"}},"paragraphs":[{"sentences":[{"translation":{"vi":"  "}}]}]}'), true, 'reading câu vi rỗng');
select is(public.content_missing_vi('reading', '{"title":{"translation":{"vi":"T"}},"paragraphs":[{"sentences":[{}]}]}'), true, 'reading câu không có translation');
select is(public.content_missing_vi('reading', '{"title":{"translation":{"vi":"T"}}}'), false, 'reading không có paragraphs');

-- kind lạ
select is(public.content_missing_vi('other', '{}'), false, 'kind lạ');
select is(public.content_missing_vi('topic_set', '{"name":"x","description":5}'), true, 'sai kiểu dữ liệu');
select is(public.content_missing_vi('reading', '{"title":{"translation":{"vi":"T"}},"paragraphs":[{"sentences":[{"translation":{"vi":"a"}}]},{"sentences":[{"translation":{"vi":null}}]}]}'), true, 'vi null');

select * from finish();
rollback;
