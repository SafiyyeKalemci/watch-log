-- =====================================================================
-- watch-log : ilk şema (migration 001)
-- Supabase > SQL Editor > New query'ye yapıştırıp "Run" ile çalıştır.
-- Not: Veritabanında değerler İngilizce tutulur (watching, movie...),
--      Türkçe karşılıkları arayüzde gösterilir.
-- =====================================================================

-- 1) YAPIMLAR: TMDB'den gelen film/dizi bilgilerinin önbelleği
create table public.titles (
  id             bigint generated always as identity primary key,
  tmdb_id        integer not null,
  type           text    not null check (type in ('movie', 'tv')),
  title          text    not null,
  original_title text,
  poster_path    text,                          -- TMDB görsel yolu, ör. /abc123.jpg
  genres         text[]  not null default '{}',
  runtime        integer,                       -- dakika (dizide ortalama bölüm süresi)
  year           integer,
  created_at     timestamptz not null default now(),
  unique (tmdb_id, type)                        -- aynı yapım iki kez eklenmesin
);

-- 2) DİZİ TAKİBİ: her dizinin genel durumu ve genel puanı
create table public.shows (
  user_id     uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  title_id    bigint not null references public.titles (id) on delete cascade,
  status      text   not null default 'watching'
              check (status in ('watching', 'completed', 'dropped', 'on_hold')),
  rating      smallint check (rating between 1 and 10),   -- 1-10 = yarım yıldızlı 5 yıldız
  started_at  date,
  finished_at date,
  primary key (user_id, title_id)
);

-- 3) İZLEME KAYITLARI: projenin kalbi, her izleme bir satır
create table public.watch_entries (
  id          bigint generated always as identity primary key,
  user_id     uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  title_id    bigint not null references public.titles (id) on delete cascade,
  kind        text   not null check (kind in ('movie', 'episode')),
  season      smallint,
  episode     smallint,
  watched_at  date,                              -- BOŞ = tarihi bilinmeyen geçmiş kaydı
  rating      smallint check (rating between 1 and 10),
  note        text,                              -- herkese açık kısa not
  is_rewatch  boolean not null default false,
  at_cinema   boolean not null default false,
  cinema_name text,
  created_at  timestamptz not null default now(),

  -- Film kaydında sezon/bölüm olmaz; bölüm kaydında sezon/bölüm zorunlu, puan yok
  constraint movie_or_episode check (
    (kind = 'movie'   and season is null     and episode is null)
    or
    (kind = 'episode' and season is not null and episode is not null and rating is null)
  ),
  -- Sinema bilgisi sadece sinemada izlenen kayıtta olabilir
  constraint cinema_name_only_at_cinema check (at_cinema or cinema_name is null)
);

-- Isı haritası, aylık özet ve yapım sayfaları için hızlı sorgu
create index watch_entries_watched_at_idx on public.watch_entries (watched_at);
create index watch_entries_title_id_idx   on public.watch_entries (title_id);

-- 4) ÖZEL NOTLAR: sadece giriş yapınca görünen notlar
-- Neden ayrı tablo? RLS satır bazında çalışır, sütun bazında değil.
-- private_note'u watch_entries içinde tutsaydık, herkese açık okuma
-- izni o sütunu da API üzerinden açığa çıkarırdı.
create table public.private_notes (
  entry_id bigint primary key references public.watch_entries (id) on delete cascade,
  user_id  uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  note     text   not null
);

-- =====================================================================
-- GÜVENLİK (Row Level Security)
-- Kural: herkes okuyabilir, sadece sahibi yazabilir. Özel notları sadece sahibi görür.
-- =====================================================================
alter table public.titles        enable row level security;
alter table public.shows         enable row level security;
alter table public.watch_entries enable row level security;
alter table public.private_notes enable row level security;

-- titles: ortak önbellek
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

-- private_notes: herkese açık okuma YOK
create policy "private_notes: sadece sahibi"
  on public.private_notes for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
