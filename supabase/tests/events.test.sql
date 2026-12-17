-- Run with `supabase test db`. Two made-up players, A and B.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'b@example.test');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-00000000000a", "role": "authenticated"}';

select lives_ok(
  $$insert into public.events (id, type, occurred_at, local_date, payload)
    values ('10000000-0000-4000-8000-000000000001', 'quest_done', now(), '2027-03-10', '{}')$$,
  'A adds an own event');
select is((select count(*)::int from public.events), 1, 'A reads own events');
select lives_ok(
  $$insert into public.events (user_id, id, type, occurred_at, local_date, payload)
    values ('00000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001', 'quest_done', now(), '2027-03-10', '{}')
    on conflict (user_id, id) do nothing$$,
  'A sends the same event again');
select is((select count(*)::int from public.events), 1, 'sending again adds nothing');
select throws_ok(
  $$insert into public.events (user_id, id, type, occurred_at, local_date, payload)
    values ('00000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000002', 'quest_done', now(), '2027-03-10', '{}')$$,
  '42501', null, 'A cannot add an event for B');
select throws_ok($$update public.events set type = 'voided'$$, '42501', null, 'an update fails');
select throws_ok($$delete from public.events$$, '42501', null, 'a delete fails');

set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-00000000000b", "role": "authenticated"}';
select is((select count(*)::int from public.events), 0, 'B cannot read the events of A');

reset role;
set local role anon;
select throws_ok($$select * from public.events$$, '42501', null, 'a visitor without login reads nothing');

select * from finish();
rollback;
