# watch-log · seyir defteri

A watch log for films & series, with a mood for every entry.

Every film and every season I watch goes into the log, and each entry can carry the **feeling it left
behind** (melancholy, warmth, mystery, calm, joy, tension, uncanny). The site turns those moods into
a heatmap, title pages, monthly pages and a yearly wrap-up.

The Turkish subtitle, *seyir defteri*, means "watching notebook", and it's also the Turkish word
for a ship's **logbook**, which is what a watch-log is.

I started writing what I watched in a paper notebook, then decided to build my own notebook instead.
I watch one episode almost every day, and existing trackers never fit that habit. Logging every
single episode wouldn't last either, so series are tracked a season at a time.

> **Status:** work in progress. See the [roadmap](ROADMAP.md) for what's done and what's next.
> The interface is in Turkish; the code, docs and data model are in English.

## Features

**Built**
- **Mood heatmap:** the last year, one square per day with a thin line between months, colored by the feeling that day left;
  tap a day to see what was watched (like GitHub's contribution graph)
- **Title pages:** poster, TMDB overview, cast and crew; for series, every season as a box colored
  by its mood (the one in progress dashed); for films, every viewing (cinema visits as tickets); my notes and the title's mood mix
- **Journal home page:** the last seven days with handwritten-style notes, this month's page
  (films, seasons, hours, dominant mood, mood distribution) and the series I'm currently watching
- **Fast logging:** TMDB search with posters; log a film, or finish a season of a series, with a
  date (or "don't remember"), a mood, half-star ratings, a short public note, an optional long note (shown in full on the
  title page, with "devamını oku" in lists) and a private note
- **"Continue watching":** one tap opens a series I'm watching, ready to finish its season or start
  the next
- **Cinema visits as tickets, home viewings as notebook pages:** films seen at the cinema are drawn
  as ticket stubs; everything else as a slip torn out of a lined notebook, tinted with its mood
- **Season-based series tracking:** one form for the status (watching, completed, on hold,
  dropped), the season in progress, the seasons finished and an overall rating; tap a season to
  cycle it through "watching" and "finished", or mark the whole series watched at once. Seasons
  finished together show up as one line ("1.–8. sezon")
- **"Bu yıl nerelere gittim?":** the summaries show the languages and countries of what I watched,
  on a globe drawn in the notebook's colors: it turns slowly, can be dragged and zoomed, and tapping
  a count (or a country in the list) flies there and lists the titles from it
- **New seasons:** title pages show whether a series is still airing and when the next season
  comes; a season that came out since I last watched a series (even one I dropped) is tagged
  "yeni", listed first under "Şu sıralar" on the home page, and announced on the admin page,
  where "Sonra" puts it off until the season after
- **Title page header:** a still from the film or series across the top, fading into the paper and
  drifting slower than the page as you scroll; the English title logo in its own colors (with a
  thin outline, so light logos still read on light stills) where TMDB has one; links to the trailer
  on YouTube (a ▶ on the poster) and to IMDb, all found through TMDB
- **Names:** foreign films and series go by their English names, Turkish productions by their
  Turkish ones (TMDB's Turkish names are often loose translations); searching in Turkish still
  works, so "esaretin bedeli" finds The Shawshank Redemption; posters come in each title's own
  language (a Korean poster for a Korean film)
- **Watch time:** episode counts and runtimes come from TMDB, so finished seasons and films add up
  to episodes and hours
- **Summaries:** a page for every month (films and series side by side, a mood calendar you can
  tap, the mood mix, what was finished, a note) and a yearly wrap-up with month-by-month moods,
  top ratings, finished series and cinema tickets
- **Moods page:** twelve mood cards; pick one to see everything that left that feeling, the notes
  written with it, and the month and genre it showed up in most
- **Watchlist and my own lists:** films and series I want to watch, added from TMDB search, with
  a note on why and a star to pin priorities. Besides the general list I can make my own lists,
  each with a mood color, a short description and its own public/private setting; a title can sit
  on several lists, and logging it takes it off all of them
- **About page:** the story of the *seyir defteri*, the twelve moods, how it's built and a live
  counter of what's in the log
- **Anonymous suggestions:** visitors can suggest something to watch or a change to the site,
  up to 750 characters, guarded against spam by a hidden honeypot field, a minimum fill time and a
  database rate limit; messages with links or rude words (Turkish and English) are turned away
- **Activity log (owner only):** every entry, series status change, watchlist and list change and
  suggestion, written by database triggers so nothing slips through; kept for six months
- **Edit and delete** any entry, with a two-step delete
- **Public journal, private pen:** anyone can read the log, only the owner can write;
  private notes never leave the database for visitors

**Planned**
- Going live on Vercel
- AI features: mood suggestions from notes, written monthly summaries, "left you feeling similar" recommendations

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Cache Components, Server Actions) + TypeScript |
| Styling | Tailwind CSS v4 with custom design tokens |
| Database & auth | Supabase (PostgreSQL, Row Level Security, Auth) |
| Film data | TMDB API |
| Globe | d3-geo (orthographic projection) + world-atlas, drawn as SVG |
| Hosting | Vercel (planned) |

## Architecture notes

**Two layers of database security.** Every table has explicit `GRANT`s (which role may touch which
table) *and* Row Level Security policies (which rows). Visitors can read entries but get no grant at
all on `private_notes`, so private notes are rejected before RLS is even evaluated.

**Private notes live in their own table.** RLS works per row, not per column. A `private_note` column
inside the public `watch_entries` table would have leaked through the public read policy.

**Unknown dates are first-class.** Back-filled history often has no date, so `watched_at` is nullable.
Undated entries count in lists and ratings but stay out of the heatmap and monthly summaries.

**Cached public pages, fresh after every write.** Public data is read with a cookie-free
visitor client inside `"use cache"` functions tagged `journal`. Every Server Action that writes
calls `updateTag("journal")`, so the home page is fast for visitors and up to date right after
I log something.

**Time zones on purpose.** "Today" for a new entry is worked out in the browser, and the
journal's weeks and months use a fixed site time zone (Europe/Istanbul), so an entry logged
after midnight never lands on the wrong day when the server runs in UTC.

**Sessions refresh at the edge.** `src/proxy.ts` (Next.js 16's renamed middleware) refreshes the
Supabase session on every request and guards `/admin`; the admin page checks again on the server.

### Data model

```
titles         TMDB cache: tmdb_id, type (movie/tv), title, poster_path, genres, runtime, year
shows          per-series status (watching / completed / dropped / on_hold), the season in
               progress (and when it began) and overall rating
watch_entries  one row per viewing: a movie, or a finished season with the day it began;
               watched_at (nullable), rating (movies only), mood, public note, rewatch, cinema
private_notes  owner-only notes, one per entry
```

Migrations live in [`supabase/migrations`](supabase/migrations).

### Moods

| Key | Label (TR) | Meaning |
| --- | --- | --- |
| `melancholy` | hüzün | a quiet sorrow; when it ends, you drift off somewhere far |
| `warmth` | sıcaklık | a closeness that warms you |
| `mystery` | gizem | a puzzle you want to solve; you piece the clues together in your head |
| `calm` | huzur | a calm far from worry; something settles into place inside |
| `joy` | neşe | a joy that lightens you; you close it with a smile |
| `tension` | gerilim | a worry that tightens inside; you wait on edge |
| `uncanny` | tuhaflık | an unsettling uncertainty; you can't tell what comes next |

The Turkish meanings live next to the colors in [`src/lib/moods.ts`](src/lib/moods.ts).

## Getting started

Requirements: Node.js 20+, a free [Supabase](https://supabase.com) project.

```bash
git clone https://github.com/SafiyyeKalemci/watch-log.git
cd watch-log
npm install
cp .env.example .env.local   # then fill in your Supabase URL and publishable key
```

1. In the Supabase SQL Editor, run every file in `supabase/migrations` in order.
2. In **Authentication → Users**, create your user, then turn off **Allow new users to sign up**.
3. Start the dev server:

```bash
npm run dev
```

Open http://localhost:3000. Sign in at `/login`.

## Security notes

- **XSS:** everything people type is rendered by React as text, never as HTML (no
  `dangerouslySetInnerHTML` anywhere), so a `<script>` in a suggestion shows up as letters.
- **SQL injection:** the app never builds SQL from strings; Supabase sends every value separately
  from the query. A test stores `x'); drop table suggestions; --` and checks it comes back as text.
- **Row Level Security** on every table, plus explicit grants: visitors can read the journal and
  send a suggestion, nothing more. The secret Supabase key is never used by the app.

## Testing

```bash
npm test            # unit tests (and database tests when TEST_DATABASE_URL is set)
npm run test:watch  # re-run on save
npm run typecheck
npm run lint
```

- **Unit tests** (Vitest) cover the logic that has no database or framework code in it:
  dates and time zones, form validation, what the series form saves, and how the heatmap, stats,
  summaries, archive and moods page are built from entries.
- **Database security tests** run every migration on a real PostgreSQL (with a small stand-in for
  Supabase's `auth` schema) and check what visitors, the owner and other signed-in users can and
  can't do: private notes stay private, visitors can't write, nobody can edit someone else's log,
  and the data rules hold. They need `TEST_DATABASE_URL` pointing at a throwaway database, and
  refuse to run against a Supabase host.
- **CI** (GitHub Actions) runs lint, type-check, every test (with a PostgreSQL service) and a
  production build on each push and pull request.

## Credits

Film and series data will come from [TMDB](https://www.themoviedb.org). This product uses the TMDB API
but is not endorsed or certified by TMDB.
