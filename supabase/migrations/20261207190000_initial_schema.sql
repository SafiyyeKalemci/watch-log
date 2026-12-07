-- =====================================================================
-- watch-log: initial schema (migration 001)
-- Run it in Supabase > SQL Editor > New query.
-- Values are stored as English keys (watching, movie...);
-- the UI shows their Turkish labels.
-- =====================================================================

-- 1) TITLES: local cache of film/series data from TMDB
create table public.titles (
  id             bigint generated always as identity primary key,
  tmdb_id        integer not null,
  type           text    not null check (type in ('movie', 'tv')),
  title          text    not null,
  original_title text,
  poster_path    text,                          -- TMDB image path, e.g. /abc123.jpg
  genres         text[]  not null default '{}',
  runtime        integer,                       -- minutes (average episode length for series)
  year           integer,
  created_at     timestamptz not null default now(),
  unique (tmdb_id, type)                        -- never cache the same title twice
);

-- 2) SHOWS: overall status and rating of each series
create table public.shows (
  user_id     uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  title_id    bigint not null references public.titles (id) on delete cascade,
  status      text   not null default 'watching'
              check (status in ('watching', 'completed', 'dropped', 'on_hold')),
  rating      smallint check (rating between 1 and 10),   -- 1-10 = five stars with halves
  started_at  date,
  finished_at date,
  primary key (user_id, title_id)
);

-- 3) WATCH ENTRIES: the heart of the app, one row per viewing
create table public.watch_entries (
  id          bigint generated always as identity primary key,
  user_id     uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  title_id    bigint not null references public.titles (id) on delete cascade,
  kind        text   not null check (kind in ('movie', 'episode')),
  season      smallint,
  episode     smallint,
  watched_at  date,                              -- NULL = past viewing with an unknown date
  rating      smallint check (rating between 1 and 10),
  note        text,                              -- short public note
  is_rewatch  boolean not null default false,
  at_cinema   boolean not null default false,
  cinema_name text,
  created_at  timestamptz not null default now(),

  -- Movies have no season/episode; episodes require both and carry no rating
  constraint movie_or_episode check (
    (kind = 'movie'   and season is null     and episode is null)
    or
    (kind = 'episode' and season is not null and episode is not null and rating is null)
  ),
  -- A cinema name only makes sense for a cinema viewing
  constraint cinema_name_only_at_cinema check (at_cinema or cinema_name is null)
);

-- Fast lookups for the heatmap, monthly summaries and title pages
create index watch_entries_watched_at_idx on public.watch_entries (watched_at);
create index watch_entries_title_id_idx   on public.watch_entries (title_id);

-- 4) PRIVATE NOTES: only visible to the signed-in owner
-- Why a separate table? RLS works per row, not per column. Keeping
-- private_note inside watch_entries would expose it through the public
-- read policy.
create table public.private_notes (
  entry_id bigint primary key references public.watch_entries (id) on delete cascade,
  user_id  uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  note     text   not null
);

-- =====================================================================
-- SECURITY (Row Level Security)
-- Rule: anyone can read, only the owner can write. Private notes are owner-only.
-- =====================================================================
alter table public.titles        enable row level security;
alter table public.shows         enable row level security;
alter table public.watch_entries enable row level security;
alter table public.private_notes enable row level security;

-- titles: shared cache
create policy "titles: herkes okur"
  on public.titles for select using (true);
create policy "titles: giriş yapan ekler"
  on public.titles for insert to authenticated with check (true);
create policy "titles: giriş yapan günceller"
  on public.titles for update to authenticated using (true) with check (true);

-- shows
create policy "shows: herkes okur"
  on public.shows for select using (true);
create policy "shows: sahibi yönetir"
  on public.shows for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- watch_entries
create policy "watch_entries: herkes okur"
  on public.watch_entries for select using (true);
create policy "watch_entries: sahibi yönetir"
  on public.watch_entries for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- private_notes: NO public read
create policy "private_notes: sadece sahibi"
  on public.private_notes for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
