-- =====================================================================
-- watch-log: watchlist (migration 005)
-- Films and series I want to watch. Public like the rest of the log;
-- only the owner can change it. Priority items are pinned to the top.
-- =====================================================================

create table public.watchlist (
  id          bigint generated always as identity primary key,
  user_id     uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  title_id    bigint not null references public.titles (id) on delete cascade,
  note        text   check (char_length(note) <= 280),   -- why I added it
  is_priority boolean not null default false,
  added_at    timestamptz not null default now(),
  unique (user_id, title_id)                              -- a title is on the list once
);

alter table public.watchlist enable row level security;

create policy "watchlist: public read"
  on public.watchlist for select using (true);
create policy "watchlist: owner manages"
  on public.watchlist for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select on public.watchlist to anon, authenticated;
grant insert, update, delete on public.watchlist to authenticated;
