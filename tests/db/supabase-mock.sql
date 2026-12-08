-- =====================================================================
-- A tiny stand-in for the parts of Supabase our migrations rely on, so the
-- migrations can run on a plain PostgreSQL (locally or in CI):
--   * the anon and authenticated roles
--   * auth.users and auth.uid()
--   * the schema grants every Supabase project starts with
-- auth.uid() reads the "signed-in" user from a setting the tests control.
-- =====================================================================

do $$
begin
  if not exists (select from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
end
$$;

drop schema if exists auth cascade;
create schema auth;
create table auth.users (id uuid primary key);

create function auth.uid() returns uuid
  language sql stable
  as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;

drop schema if exists public cascade;
create schema public;
grant usage on schema public to anon, authenticated;
