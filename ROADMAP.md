# Roadmap

Where watch-log is and where it is going. Checked items are done.

## Phase 0 · Foundation ✅
- [x] Next.js 16 + TypeScript + Tailwind setup
- [x] Database schema, RLS policies and Data API grants
- [x] Sign-in, protected admin area, sign-out
- [x] Mood-journal design tokens and fonts

## Phase 1 · Logging (MVP) ✅
- [x] TMDB search through a server-side route (API key never reaches the browser)
- [x] Add entry: film or series, date (or "don't remember"), mood, note, private note, cinema
- [x] Half-star ratings and cinema visits shown as tickets
- [x] "Continue watching" shortcut for the series I'm watching
- [x] Edit and delete entries; series status (watching, completed, dropped)
- [x] Site header and footer; placeholder pages for upcoming sections

## Phase 2 · The public journal ✅
- [x] Home page: the last seven days and the mood heatmap (tap a day to see what was watched)
- [x] Title page: details, my seasons colored by mood, my notes
- [x] Archive: poster grid with filters (type, mood, year watched) and sorting, kept in the URL
- [x] Moods page: mood cards (twelve since the polish pass); tap one to see what left that feeling (posters, notes, stats) on the same page
- [x] Watchlist: films and series I want to watch, added from TMDB search; mark one as watched to log it
- [x] Hamburger menu on phones
- [x] Season-based series tracking: status, season in progress, finished seasons; watch time from TMDB
- [x] About page: the story of the *seyir defteri*, the seven moods, how it's built, a counter
- [x] Anonymous suggestion form on the About page (spam guard: honeypot, fill time, rate limit)
- [x] Activity log for the owner: entries, series, watchlist and suggestions, kept for six months
- [x] Monthly page: films and series side by side, a mood calendar (tap a day), mood mix, what was finished, a note
- [x] Yearly wrap-up ("so far" while the year runs): month-by-month moods, top ratings, finished series, cinema tickets
- [x] Mobile and tablet pass over every page

## Phase 2.5 · Polish before launch
- [x] Trailer (YouTube) and IMDb links on title pages, found through TMDB
- [x] Heatmap shows a whole year, with a thin line between months
- [x] Long note on an entry, shown on its title page; "devamını oku" on shortened notes
- [x] Suggestion form: 750-character limit with a counter, word filter, no links; XSS and SQL injection tests
- [x] Home viewings as torn notebook-page cards (cinema visits stay tickets)
- [x] My own lists ("tekrar izlenecekler"), each with its own color, description and public/private setting
- [x] Country and language mix in the summaries: "Bu yıl nerelere gittim?" with a globe to turn, zoom and tap
- [x] Series status from TMDB (ongoing / ended) and a "new season is out" notice
- [x] Backdrop still across the top of the title page, fading into the paper (with parallax)
- [x] English names for foreign titles (Turkish for Turkish productions), title logos in their own colors, posters in the original language
- [x] Five more moods: hayal kırıklığı, sıkıntı, özlem, umut, nostalji (twelve in all)

## Tests
- [x] Unit tests (Vitest) for dates, form validation, season tracking, heatmap and archive logic
- [x] Database security tests: RLS policies, grants and constraints against a real PostgreSQL
- [x] GitHub Actions: lint, type-check, tests and build on every push
- [ ] End-to-end tests (Playwright) with a separate test database, once the site is deployed

## Phase 3 · Ship it
- [ ] Deploy on Vercel (Frankfurt region, next to the database)
- [ ] Keep-alive job so the free Supabase project never pauses
- [ ] Screenshots in this README

## Phase 4 · History
- [x] Mark whole seasons as watched without dates
- [ ] Import from a Letterboxd CSV export

## Phase 5 · AI
- [ ] Written monthly summary generated from the month's stats
- [ ] Mood suggestion from a note, measured against my own labels
- [ ] "Left you feeling similar" recommendations (embeddings with pgvector)

## Later
- [ ] Actor pages: everything I watched with them
- [ ] Similar titles on title pages, one tap to add to the watchlist
- [ ] Turkish / English interface
- [ ] Dark "night notebook" theme
