-- =====================================================================
-- watch-log: my own lists (migration 011)
-- Besides the general watchlist ("Genel"), any number of named lists,
-- like "Üzgünken izlenecekler". Each list is public or private; a
-- private list and everything on it never reaches visitors (RLS).
-- A title can be on several lists, with its own note and priority star
-- on each. The old watchlist rows become the "Genel" list.
-- =====================================================================

create table public.lists (
  id          bigint generated always as identity primary key,
  user_id     uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  name        text   not null check (char_length(btrim(name)) between 1 and 60),
  description text   check (char_length(description) <= 160),
  -- One of the seven mood colors, or none
  color       text   check (color in ('melancholy', 'warmth', 'mystery', 'calm', 'joy', 'tension', 'uncanny')),
  is_public   boolean not null default true,
  -- The general watchlist: always there, always public
  is_default  boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (user_id, name),
  constraint default_list_is_public check (not is_default or is_public)
);

create unique index lists_one_default_idx on public.lists (user_id) where is_default;

alter table public.lists enable row level security;

create policy "lists: public read"
  on public.lists for select using (is_public);
create policy "lists: owner manages"
  on public.lists for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select on public.lists to anon, authenticated;
grant insert, update, delete on public.lists to authenticated;

-- The general list can be renamed in the UI only by changing code: it can't be deleted
create function public.keep_default_list() returns trigger
  language plpgsql
  set search_path = public
  as $$
begin
  if old.is_default then
    raise exception 'the general list cannot be deleted' using errcode = 'P0002';
  end if;
  return old;
end
$$;

create trigger keep_default_list
  before delete on public.lists
  for each row execute function public.keep_default_list();

-- Every owner who already has a watchlist (or an account) gets a "Genel" list
insert into public.lists (user_id, name, is_default)
select id, 'Genel', true from auth.users
on conflict do nothing;

-- --- watchlist rows now belong to a list ---------------------------------
alter table public.watchlist add column list_id bigint references public.lists (id) on delete cascade;

update public.watchlist w
set list_id = l.id
from public.lists l
where l.user_id = w.user_id and l.is_default;

alter table public.watchlist alter column list_id set not null;
alter table public.watchlist drop constraint watchlist_user_id_title_id_key;
alter table public.watchlist add constraint watchlist_list_id_title_id_key unique (list_id, title_id);
create index watchlist_title_id_idx on public.watchlist (title_id);

-- Added without a list: it goes on the general one (made on first use)
create function public.watchlist_default_list() returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $$
begin
  if new.list_id is null then
    select id into new.list_id from public.lists where user_id = new.user_id and is_default;
    if new.list_id is null then
      insert into public.lists (user_id, name, is_default) values (new.user_id, 'Genel', true)
      returning id into new.list_id;
    end if;
  end if;
  return new;
end
$$;

create trigger watchlist_default_list
  before insert on public.watchlist
  for each row execute function public.watchlist_default_list();

-- Visitors only see items on public lists; the owner sees all of them
drop policy "watchlist: public read" on public.watchlist;
create policy "watchlist: public read"
  on public.watchlist for select
  using (exists (select 1 from public.lists l where l.id = list_id and l.is_public));

-- The owner can only put things on their own lists
drop policy "watchlist: owner manages" on public.watchlist;
create policy "watchlist: owner manages"
  on public.watchlist for all to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid()))
  );

-- --- Activity log ----------------------------------------------------------

-- lists: created, renamed, made public or private, deleted
create function public.log_list() returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $$
begin
  if tg_op = 'INSERT' then
    if not new.is_default then
      perform public.write_activity('watchlist', 'created', '“' || new.name || '” listesi oluşturuldu', null);
    end if;
  elsif tg_op = 'DELETE' then
    perform public.write_activity('watchlist', 'deleted', '“' || old.name || '” listesi silindi', null);
  else
    if old.name is distinct from new.name then
      perform public.write_activity('watchlist', 'updated',
        '“' || old.name || '” listesinin adı değişti: “' || new.name || '”', null);
    end if;
    if old.is_public is distinct from new.is_public then
      perform public.write_activity('watchlist', 'updated',
        '“' || new.name || '” listesi ' || case when new.is_public then 'herkese açıldı' else 'gizlendi' end, null);
    end if;
  end if;
  return null;
end
$$;

create trigger log_list
  after insert or update of name, is_public or delete on public.lists
  for each row execute function public.log_list();

-- watchlist: which list it went on or came off ("listeye" alone for the general one)
create or replace function public.log_watchlist() returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $$
declare
  r record := coalesce(new, old);
  name text;
  list record;
  to_list text;
  from_list text;
  watched boolean;
  started boolean;
begin
  select l.name, l.is_default into list from public.lists l where l.id = r.list_id;
  -- The list itself is being deleted: one line for the list is enough
  if not found then
    return null;
  end if;
  select t.title into name from public.titles t where t.id = r.title_id;
  name := coalesce(name, 'Bilinmeyen yapım');
  to_list := case when list.is_default then 'listeye' else '“' || list.name || '” listesine' end;
  from_list := case when list.is_default then 'listeden' else '“' || list.name || '” listesinden' end;

  if tg_op = 'INSERT' then
    perform public.write_activity('watchlist', 'created', name || ' ' || to_list || ' eklendi', r.title_id);
  else
    select exists (
      select 1 from public.watch_entries e
      where e.title_id = old.title_id and e.created_at > now() - interval '5 minutes'
    ) into watched;
    select exists (select 1 from public.shows s where s.title_id = old.title_id) into started;
    perform public.write_activity(
      'watchlist', 'deleted',
      name || case
                when watched then ' izlendi, ' || from_list || ' çıktı'
                when started then ' izlenmeye başlandı, ' || from_list || ' çıktı'
                else ' ' || from_list || ' çıkarıldı'
              end,
      r.title_id
    );
  end if;
  return null;
end
$$;

revoke execute on function public.log_list() from public, anon, authenticated;
revoke execute on function public.watchlist_default_list() from public, anon, authenticated;
revoke execute on function public.keep_default_list() from public, anon, authenticated;
