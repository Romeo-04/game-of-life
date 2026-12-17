-- The game is a list of events. A device sends its new events and reads the others.
-- Rows are only added: there is no update and no delete for players.
create table public.events (
  seq bigint generated always as identity unique,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  type text not null,
  occurred_at timestamptz not null,
  local_date date not null,
  payload jsonb not null check (pg_column_size(payload) < 65536),
  primary key (user_id, id)
);
create index events_user_seq on public.events (user_id, seq);

alter table public.events enable row level security;

-- New tables are not open to the Data API by default. Only a player who logged in can read and add.
revoke all on public.events from anon, authenticated;
grant select, insert on public.events to authenticated;

create policy "read own events" on public.events for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "add own events" on public.events for insert to authenticated
  with check ((select auth.uid()) = user_id);
