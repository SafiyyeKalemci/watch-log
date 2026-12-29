-- =====================================================================
-- watch-log: shorter suggestions (migration 010)
-- Suggestions now go up to 750 characters (was 1000), the same limit the
-- form and the server action apply. The word filter and the "no links"
-- rule live in the server action (src/lib/suggestion.ts), so the word list
-- can change without a migration; visitors can only reach the table
-- through that action's checks or the rules below.
-- =====================================================================

alter table public.suggestions
  drop constraint suggestions_message_check,
  add constraint suggestions_message_check check (char_length(message) between 3 and 750);
