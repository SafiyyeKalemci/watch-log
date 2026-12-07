-- =====================================================================
-- watch-log: rename RLS policies to English (migration 004)
-- Behavior is unchanged; only the policy names change.
-- =====================================================================

alter policy "titles: herkes okur" on public.titles rename to "titles: public read";
alter policy "titles: giriş yapan ekler" on public.titles rename to "titles: signed-in insert";
alter policy "titles: giriş yapan günceller" on public.titles rename to "titles: signed-in update";

alter policy "shows: herkes okur" on public.shows rename to "shows: public read";
alter policy "shows: sahibi yönetir" on public.shows rename to "shows: owner manages";

alter policy "watch_entries: herkes okur" on public.watch_entries rename to "watch_entries: public read";
alter policy "watch_entries: sahibi yönetir" on public.watch_entries rename to "watch_entries: owner manages";

alter policy "private_notes: sadece sahibi" on public.private_notes rename to "private_notes: owner only";
