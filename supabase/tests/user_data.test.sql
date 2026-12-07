begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

select tests.create_user('a@example.com') as a \gset
select tests.create_user('b@example.com') as b \gset

insert into public.user_data(user_id, data) values (:'a', '{}'), (:'b', '{}');

select tests.authenticate_as(:'a');

select is((select count(*) from public.user_data), 1::bigint, 'A chỉ thấy dòng của mình');
select is((select count(*) from public.user_data where user_id = :'b'), 0::bigint, 'A không thấy dòng của B');
select throws_ok(
  format($$insert into public.user_data(user_id, data) values (%L, '{}')$$, :'b'),
  '42501', null, 'A không ghi được dòng của B');

select * from finish();
rollback;
