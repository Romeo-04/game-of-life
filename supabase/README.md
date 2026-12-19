# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.

## Test the database without Docker

`npm run db-test` starts a throwaway Postgres on this machine (port 54329), applies the migrations and runs
`supabase/tests/*.test.sql`. It needs PostgreSQL 15 or later. Set `PG_BIN` to the folder of `initdb` and
`psql` if they are not on the PATH, for example `PG_BIN="C:/Program Files/PostgreSQL/18/bin"`.

`supabase/tests/stand-in.sql` replaces the parts of Supabase the tests use: the `anon` and `authenticated`
roles, `auth.users`, `auth.uid()` and Supabase's default grants on new tables, plus the few pgTAP functions
the tests call. This is a copy, not the real project. Before a release, run `supabase test db` and the
security advisor on the real project as well.
