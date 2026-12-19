-- =====================================================================
-- watch-log: season-based series tracking (migration 008)
-- Series are no longer logged episode by episode. A series entry now
-- means "I finished season N": watched_at is the day it ended,
-- started_at the day it began (both optional for past viewings).
-- The season in progress lives on the show itself (current_season),
-- so it only becomes an entry once it is finished.
-- =====================================================================

-- Safety net: stop here instead of losing episode entries
do $$
begin
  if exists (select 1 from public.watch_entries where kind = 'episode') then
    raise exception 'watch_entries still has episode rows; convert or delete them before this migration';
  end if;
end
$$;

-- --- watch_entries: movie | season --------------------------------------
alter table public.watch_entries drop constraint movie_or_episode;
alter table public.watch_entries drop constraint watch_entries_kind_check;
alter table public.watch_entries drop column episode;
alter table public.watch_entries add column started_at date;

alter table public.watch_entries
  add constraint watch_entries_kind_check check (kind in ('movie', 'season')),
  -- Films have no season or start day; seasons need a number and carry no
  -- rating (the series is rated as a whole on shows)
  add constraint movie_or_season check (
    (kind = 'movie'  and season is null and started_at is null)
    or
    (kind = 'season' and season is not null and season >= 1 and rating is null)
  ),
  add constraint started_before_finished check (
    started_at is null or watched_at is null or started_at <= watched_at
  );

-- A season is finished once (a rewatch can repeat it)
create unique index watch_entries_one_season_idx
  on public.watch_entries (user_id, title_id, season)
  where kind = 'season' and not is_rewatch;

-- --- shows: the season in progress --------------------------------------
alter table public.shows
  add column current_season smallint check (current_season >= 1),
  add column current_season_started_at date;

-- --- Activity log messages ----------------------------------------------

-- watch_entries: "Game of Thrones · 3. sezon bitti (hüzün)"
create or replace function public.log_watch_entry() returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $$
declare
  r record := coalesce(new, old);
  name text;
  verb text;
begin
  select t.title into name from public.titles t where t.id = r.title_id;
  name := coalesce(name, 'Bilinmeyen yapım')
       || case when r.kind = 'season' then ' · ' || r.season || '. sezon' else '' end;
  verb := case tg_op
            when 'INSERT' then case when r.kind = 'season' then 'bitti' else 'eklendi' end
            when 'UPDATE' then 'kaydı düzenlendi'
            else 'kaydı silindi'
          end;
  perform public.write_activity(
    'entry',
    case tg_op when 'INSERT' then 'created' when 'UPDATE' then 'updated' else 'deleted' end,
    name || ' ' || verb
      || case when tg_op = 'INSERT' and r.mood is not null then ' (' || public.mood_label(r.mood) || ')' else '' end,
    r.title_id
  );
  return null;
end
$$;

-- shows: a series started, its status changed, or a new season began
drop trigger log_show_status on public.shows;
drop function public.log_show_status();

create or replace function public.log_show() returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $$
declare
  name text;
begin
  select t.title into name from public.titles t where t.id = new.title_id;
  name := coalesce(name, 'Bilinmeyen dizi');

  if tg_op = 'INSERT' then
    perform public.write_activity(
      'show', 'created',
      case
        when new.status = 'watching' then
          name || ' izlenmeye başlandı'
            || case when new.current_season is not null then ' (' || new.current_season || '. sezon)' else '' end
        -- A series logged after the fact, e.g. one watched years ago
        else name || ' eklendi (' || public.status_label(new.status) || ')'
      end,
      new.title_id
    );
    return null;
  end if;

  if old.status is distinct from new.status then
    perform public.write_activity(
      'show', 'updated',
      name || ' durumu: ' || public.status_label(old.status) || ' → ' || public.status_label(new.status),
      new.title_id
    );
  end if;

  if new.current_season is not null and old.current_season is distinct from new.current_season then
    perform public.write_activity(
      'show', 'updated',
      name || ' · ' || new.current_season || '. sezona başlandı',
      new.title_id
    );
  end if;
  return null;
end
$$;

create trigger log_show
  after insert or update of status, current_season on public.shows
  for each row execute function public.log_show();

-- watchlist: a series leaves the list when it is started, not finished
create or replace function public.log_watchlist() returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $$
declare
  r record := coalesce(new, old);
  name text;
  watched boolean;
  started boolean;
begin
  select t.title into name from public.titles t where t.id = r.title_id;
  name := coalesce(name, 'Bilinmeyen yapım');
  if tg_op = 'INSERT' then
    perform public.write_activity('watchlist', 'created', name || ' listeye eklendi', r.title_id);
  else
    select exists (
      select 1 from public.watch_entries e
      where e.title_id = old.title_id and e.created_at > now() - interval '5 minutes'
    ) into watched;
    select exists (select 1 from public.shows s where s.title_id = old.title_id) into started;
    perform public.write_activity(
      'watchlist', 'deleted',
      name || case
                when watched then ' izlendi, listeden çıktı'
                when started then ' izlenmeye başlandı, listeden çıktı'
                else ' listeden çıkarıldı'
              end,
      r.title_id
    );
  end if;
  return null;
end
$$;

revoke execute on function public.log_show() from public, anon, authenticated;
