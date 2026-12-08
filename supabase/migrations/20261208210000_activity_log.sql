-- =====================================================================
-- watch-log: activity log (migration 007)
-- A record of what happened on the site: entries logged, edited or
-- deleted, series status changes, watchlist additions and removals, and
-- suggestions received or deleted. Written only by the triggers below, so
-- nothing slips through, not even a change made by hand in the dashboard.
-- Owner-only to read; nobody can write, edit or delete it directly.
-- Kept for six months.
-- Not logged on purpose (noise): priority stars, read/unread on
-- suggestions, watchlist note edits.
-- =====================================================================

create table public.activity_log (
  id       bigint generated always as identity primary key,
  at       timestamptz not null default now(),
  kind     text not null check (kind in ('entry', 'show', 'watchlist', 'suggestion')),
  action   text not null check (action in ('created', 'updated', 'deleted')),
  message  text not null,
  -- No foreign key on purpose: a log line must survive its title being deleted
  title_id bigint
);

create index activity_log_at_idx on public.activity_log (at desc);

alter table public.activity_log enable row level security;

create policy "activity_log: owner reads"
  on public.activity_log for select to authenticated using (true);

-- Read-only for the owner; no INSERT/UPDATE/DELETE grant for anyone
grant select on public.activity_log to authenticated;

-- --- Helpers ----------------------------------------------------------

-- Turkish labels, matching src/lib/moods.ts and src/lib/show-status.ts
create function public.mood_label(mood text) returns text
  language sql immutable
  as $$
    select case mood
      when 'melancholy' then 'hüzün'   when 'warmth' then 'sıcaklık'
      when 'mystery' then 'gizem'      when 'calm' then 'huzur'
      when 'joy' then 'neşe'           when 'tension' then 'gerilim'
      when 'uncanny' then 'tuhaflık'   else null
    end
  $$;

create function public.status_label(status text) returns text
  language sql immutable
  as $$
    select case status
      when 'watching' then 'izliyorum' when 'completed' then 'bitti'
      when 'on_hold' then 'ara verdim' when 'dropped' then 'bıraktım'
      else status
    end
  $$;

-- Writes one line and drops lines older than six months
create function public.write_activity(p_kind text, p_action text, p_message text, p_title_id bigint)
  returns void
  language plpgsql
  security definer
  set search_path = public
  as $$
begin
  insert into public.activity_log (kind, action, message, title_id)
  values (p_kind, p_action, p_message, p_title_id);
  delete from public.activity_log where at < now() - interval '6 months';
end
$$;

-- --- Triggers ---------------------------------------------------------

-- watch_entries: "Reply 1988 · 1×7 eklendi (hüzün)"
create function public.log_watch_entry() returns trigger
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
       || case when r.kind = 'episode' then ' · ' || r.season || '×' || r.episode else '' end;
  verb := case tg_op when 'INSERT' then 'eklendi' when 'UPDATE' then 'kaydı düzenlendi' else 'kaydı silindi' end;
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

create trigger log_watch_entry
  after insert or update or delete on public.watch_entries
  for each row execute function public.log_watch_entry();

-- shows: only status changes, "Reply 1988 durumu: izliyorum → bitti"
create function public.log_show_status() returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $$
declare
  name text;
begin
  select t.title into name from public.titles t where t.id = new.title_id;
  perform public.write_activity(
    'show', 'updated',
    coalesce(name, 'Bilinmeyen dizi') || ' durumu: '
      || public.status_label(old.status) || ' → ' || public.status_label(new.status),
    new.title_id
  );
  return null;
end
$$;

create trigger log_show_status
  after update of status on public.shows
  for each row when (old.status is distinct from new.status)
  execute function public.log_show_status();

-- watchlist: added, removed, or "watched" (removed right after being logged)
create function public.log_watchlist() returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $$
declare
  r record := coalesce(new, old);
  name text;
  watched boolean;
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
    perform public.write_activity(
      'watchlist', 'deleted',
      name || case when watched then ' izlendi, listeden çıktı' else ' listeden çıkarıldı' end,
      r.title_id
    );
  end if;
  return null;
end
$$;

create trigger log_watchlist
  after insert or delete on public.watchlist
  for each row execute function public.log_watchlist();

-- suggestions: "Yeni öneri geldi (izleme önerisi, anonim)"
create function public.log_suggestion() returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $$
declare
  r record := coalesce(new, old);
  what text := case r.kind when 'watch' then 'izleme önerisi' else 'site hakkında' end;
begin
  if tg_op = 'INSERT' then
    perform public.write_activity(
      'suggestion', 'created',
      'Yeni öneri geldi (' || what || ', ' || coalesce(r.name, 'anonim') || ')',
      null
    );
  else
    perform public.write_activity('suggestion', 'deleted', 'Öneri silindi (' || what || ')', null);
  end if;
  return null;
end
$$;

create trigger log_suggestion
  after insert or delete on public.suggestions
  for each row execute function public.log_suggestion();

-- Nobody calls these directly; they only run as triggers
revoke execute on function public.write_activity(text, text, text, bigint) from public, anon, authenticated;
revoke execute on function public.log_watch_entry() from public, anon, authenticated;
revoke execute on function public.log_show_status() from public, anon, authenticated;
revoke execute on function public.log_watchlist() from public, anon, authenticated;
revoke execute on function public.log_suggestion() from public, anon, authenticated;
