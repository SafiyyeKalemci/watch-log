-- =====================================================================
-- watch-log: "new season is out" notices
-- When a series gets a season I haven't seen, the admin page says so.
-- "Sonra" waves that one season away: it's remembered here, so the
-- notice comes back only for a later season.
-- =====================================================================

alter table public.shows
  add column dismissed_season smallint check (dismissed_season >= 1);

comment on column public.shows.dismissed_season is
  'Last season whose "new season" notice I dismissed; later seasons notify again';
