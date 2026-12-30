-- =====================================================================
-- watch-log: where titles come from, for "Bu yıl nerelere gittim?"
-- The original language (ISO 639-1, as TMDB gives it) and the
-- production countries (ISO 3166-1 alpha-2) are cached with each title,
-- so the summaries don't have to ask TMDB.
-- =====================================================================

alter table public.titles
  add column original_language text check (original_language ~ '^[a-z]{2,3}$'),
  add column countries text[] not null default '{}'
    check (array_position(countries, null) is null and cardinality(countries) <= 20);
