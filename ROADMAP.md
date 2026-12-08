# Roadmap

Where watch-log is and where it is going. Checked items are done.

## Phase 0 · Foundation ✅
- [x] Next.js 16 + TypeScript + Tailwind setup
- [x] Database schema, RLS policies and Data API grants
- [x] Sign-in, protected admin area, sign-out
- [x] Mood-journal design tokens and fonts

## Phase 1 · Logging (MVP)
- [x] TMDB search through a server-side route (API key never reaches the browser)
- [x] Add entry: film or episode, date (or "don't remember"), mood, note, private note, cinema
- [x] Half-star ratings and cinema visits shown as tickets
- [ ] "Next episode" shortcut for the series I'm watching
- [ ] Edit and delete entries; series status (watching, completed, dropped)

## Phase 2 · The public journal
- [ ] Home page: this week's entries and the mood heatmap
- [ ] Title page: details, my episodes colored by mood, my notes
- [ ] Archive with filters (type, mood, year)
- [ ] Posters with `next/image`; works well on phones

## Phase 3 · Ship it
- [ ] Deploy on Vercel (Frankfurt region, next to the database)
- [ ] GitHub Actions: lint and type-check on every push
- [ ] Keep-alive job so the free Supabase project never pauses
- [ ] Screenshots in this README

## Phase 4 · Summaries
- [ ] Monthly page: counts, dominant mood, mood distribution
- [ ] Yearly wrap-up

## Phase 5 · History
- [ ] Mark whole seasons as watched without dates
- [ ] Import from a Letterboxd CSV export

## Phase 6 · AI
- [ ] Written monthly summary generated from the month's stats
- [ ] Mood suggestion from a note, measured against my own labels
- [ ] "Left you feeling similar" recommendations (embeddings with pgvector)

## Later
- [ ] Turkish / English interface
- [ ] Dark "night notebook" theme
- [ ] Tests (Vitest, Playwright)
