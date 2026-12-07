-- =====================================================================
-- watch-log: Data API grants (migration 002)
--
-- Why? New Supabase projects don't expose public tables to the Data API
-- automatically. RLS answers "who sees which rows", but without a table
-- grant the request is rejected with "42501 permission denied" before
-- RLS is even evaluated.
--
-- Two layers of security:
--   1) GRANT -> what each role may do to each table (the coarse gate)
--   2) RLS   -> which rows that role may touch (the fine-grained rule)
-- =====================================================================

-- Visitors (anon) and the signed-in user can read the public tables
grant select on public.titles, public.shows, public.watch_entries
  to anon, authenticated;

-- The signed-in user can write (RLS decides which rows)
grant insert, update on public.titles to authenticated;
grant insert, update, delete on public.shows, public.watch_entries
  to authenticated;

-- Private notes: NO grant for visitors (rejected before RLS runs)
grant select, insert, update, delete on public.private_notes to authenticated;
