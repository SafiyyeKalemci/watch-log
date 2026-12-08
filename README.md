# watch-log · a mood journal for films & series

A personal watch log where every film and episode leaves a **color**: the feeling it left behind.
Instead of star ratings alone, each entry can carry a mood (melancholy, warmth, mystery, calm, joy,
tension, uncanny), and the site turns those moods into a heatmap, monthly pages and a yearly wrap-up.

I started writing what I watched in a paper notebook, then decided to build my own notebook instead.
I watch one episode almost every day, and existing trackers never fit that habit.

> **Status:** work in progress. See the [roadmap](ROADMAP.md) for what's done and what's next.
> The interface is in Turkish; the code, docs and data model are in English.

## Features

**Built**
- Public journal, private pen: anyone can read the log, only the owner can write
- Email/password sign-in with a protected admin area
- "Mood journal" design system: dot-grid paper, washi tape, handwritten notes, seven pastel moods

**Planned**
- Log a film or an episode in seconds, with TMDB search and posters
- Mood heatmap, monthly pages and a yearly summary
- Cinema visits shown as ticket stubs
- AI features: mood suggestions from notes, written monthly summaries, "left you feeling similar" recommendations

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Cache Components, Server Actions) + TypeScript |
| Styling | Tailwind CSS v4 with custom design tokens |
| Database & auth | Supabase (PostgreSQL, Row Level Security, Auth) |
| Film data | TMDB API |
| Hosting | Vercel (planned) |

## Architecture notes

**Two layers of database security.** Every table has explicit `GRANT`s (which role may touch which
table) *and* Row Level Security policies (which rows). Visitors can read entries but get no grant at
all on `private_notes`, so private notes are rejected before RLS is even evaluated.

**Private notes live in their own table.** RLS works per row, not per column. A `private_note` column
inside the public `watch_entries` table would have leaked through the public read policy.

**Unknown dates are first-class.** Back-filled history often has no date, so `watched_at` is nullable.
Undated entries count in lists and ratings but stay out of the heatmap and monthly summaries.

**Sessions refresh at the edge.** `src/proxy.ts` (Next.js 16's renamed middleware) refreshes the
Supabase session on every request and guards `/admin`; the admin page checks again on the server.

### Data model

```
titles         TMDB cache: tmdb_id, type (movie/tv), title, poster_path, genres, runtime, year
shows          per-series status (watching / completed / dropped / on_hold) and overall rating
watch_entries  one row per viewing: movie or episode, watched_at (nullable), rating (movies only),
               mood, public note, rewatch, cinema
private_notes  owner-only notes, one per entry
```

Migrations live in [`supabase/migrations`](supabase/migrations).

### Moods

| Key | Label (TR) | Meaning |
| --- | --- | --- |
| `melancholy` | hüzün | a quiet sadness |
| `warmth` | sıcaklık | tenderness, closeness |
| `mystery` | gizem | curiosity, wanting to solve it |
| `calm` | huzur | peace, slowness |
| `joy` | neşe | lightness, laughter |
| `tension` | gerilim | suspense, a racing heart |
| `uncanny` | tuhaflık | unsettling and unreadable; you can't tell what happens next |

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

## Credits

Film and series data will come from [TMDB](https://www.themoviedb.org). This product uses the TMDB API
but is not endorsed or certified by TMDB.
