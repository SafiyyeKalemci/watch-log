-- =====================================================================
-- watch-log: mood column (migration 003)
-- Each watch entry can carry an optional "mood" (the feeling it left).
-- The heatmap, monthly summaries and future AI features build on it.
--
-- Stored as English keys; Turkish labels and colors live in
-- src/lib/moods.ts.
--   melancholy = hüzün      warmth  = sıcaklık    mystery = gizem
--   calm       = huzur      joy     = neşe        tension = gerilim
--   uncanny    = tuhaflık
-- =====================================================================

alter table public.watch_entries
  add column mood text
  check (mood in ('melancholy', 'warmth', 'mystery', 'calm', 'joy', 'tension', 'uncanny'));

-- For "most common mood this month" queries
create index watch_entries_mood_idx on public.watch_entries (mood) where mood is not null;
