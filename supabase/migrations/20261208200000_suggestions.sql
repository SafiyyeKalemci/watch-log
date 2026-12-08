-- =====================================================================
-- watch-log: suggestions (migration 006)
-- Anyone can send a suggestion (something to watch, or about the site),
-- anonymously if they like. Nobody but the signed-in owner can read them:
-- visitors get INSERT and nothing else.
-- =====================================================================

create table public.suggestions (
  id         bigint generated always as identity primary key,
  kind       text   not null check (kind in ('watch', 'site')),   -- watch: something to watch; site: about the site
  message    text   not null check (char_length(message) between 3 and 1000),
  name       text   check (char_length(name) <= 60),
  contact    text   check (char_length(contact) <= 120),
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);

create index suggestions_created_at_idx on public.suggestions (created_at desc);

alter table public.suggestions enable row level security;

-- Write-only for visitors: they can add a new, unread suggestion and that's all
create policy "suggestions: anyone can send"
  on public.suggestions for insert to anon, authenticated
  with check (is_read = false);

-- Sign-ups are closed, so "authenticated" is only ever the owner
create policy "suggestions: owner reads"
  on public.suggestions for select to authenticated using (true);
create policy "suggestions: owner updates"
  on public.suggestions for update to authenticated using (true) with check (true);
create policy "suggestions: owner deletes"
  on public.suggestions for delete to authenticated using (true);

grant insert on public.suggestions to anon, authenticated;
grant select, update, delete on public.suggestions to authenticated;

-- Rate limit in the database itself, so no client can get around it:
-- at most 20 suggestions per hour across the whole site.
create function public.suggestions_rate_limit() returns trigger
  language plpgsql
  security definer            -- visitors can't read the table, the check needs to
  set search_path = public
  as $$
begin
  if (select count(*) from public.suggestions where created_at > now() - interval '1 hour') >= 20 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return new;
end
$$;

revoke execute on function public.suggestions_rate_limit() from public, anon, authenticated;

create trigger suggestions_rate_limit
  before insert on public.suggestions
  for each row execute function public.suggestions_rate_limit();
