-- A stand-in for the parts of Supabase and pgTAP that `events.test.sql` uses. Only `scripts/db-test.mjs` loads it.
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
create schema auth;
create schema extensions;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
                  nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
grant usage on schema public, auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
-- Supabase opens new tables in public to both roles. The migration must close them itself.
alter default privileges in schema public grant all on tables to anon, authenticated;

create function public.plan(n int) returns text language sql as $$ select '1..' || n $$;
create function public.lives_ok(q text, d text) returns text language plpgsql as $$
begin execute q; return 'ok - ' || d;
exception when others then return 'not ok - ' || d || ' (' || sqlstate || ' ' || sqlerrm || ')'; end $$;
create function public.is(a anyelement, b anyelement, d text) returns text language sql as $$
  select case when a is not distinct from b then 'ok - ' || d else 'not ok - ' || d || ' (got ' || a::text || ', want ' || b::text || ')' end $$;
create function public.throws_ok(q text, code char(5), m text, d text) returns text language plpgsql as $$
begin execute q; return 'not ok - ' || d || ' (no error)';
exception when others then
  if sqlstate = code then return 'ok - ' || d; end if;
  return 'not ok - ' || d || ' (' || sqlstate || ')'; end $$;
create function public.finish() returns setof text language sql as $$ select 'done'::text $$;
grant execute on all functions in schema public to anon, authenticated;
