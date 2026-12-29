-- =====================================================================
-- watch-log: long note on an entry (migration 009)
-- The short note (note, 280 characters) shows everywhere an entry is
-- listed. The long note is for when there is more to say: it is public
-- like the short note and is shown in full on the title page only.
-- =====================================================================

alter table public.watch_entries
  add column long_note text check (char_length(long_note) <= 5000);
