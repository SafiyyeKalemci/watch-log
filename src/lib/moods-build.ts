/**
 * Pure logic behind the moods page: for each mood, which titles left it,
 * my notes written with it and a few small stats.
 */
import { MOODS, type MoodKey } from "./moods";

export type MoodRow = {
  id: number;
  title_id: number;
  kind: "movie" | "episode";
  season: number | null;
  episode: number | null;
  watched_at: string | null;
  mood: MoodKey | null;
  note: string | null;
  created_at: string;
  titles: {
    id: number;
    type: "movie" | "tv";
    title: string;
    year: number | null;
    poster_path: string | null;
    genres: string[] | null;
  };
};

export type MoodTitle = {
  id: number;
  type: "movie" | "tv";
  title: string;
  year: number | null;
  posterPath: string | null;
  /** Entries of this title with this mood */
  count: number;
  /** All logged entries of this title */
  total: number;
};

export type MoodNote = {
  id: number;
  titleId: number;
  title: string;
  note: string;
  date: string | null;
  label: string;
};

export type MoodSummary = {
  key: MoodKey;
  titleCount: number;
  entryCount: number;
  /** Most often first */
  titles: MoodTitle[];
  /** Newest first, at most five */
  notes: MoodNote[];
  /** "2026-11": the month with the most entries of this mood */
  topMonth: string | null;
  topGenre: string | null;
};

/** The key with the highest count; ties go to the first one seen */
function topOf(counts: Map<string, number>): string | null {
  let best: string | null = null;
  for (const [key, count] of counts) if (best === null || count > counts.get(best)!) best = key;
  return best;
}

/** @param rows every entry, newest first */
export function buildMoods(rows: MoodRow[]): MoodSummary[] {
  const totals = new Map<number, number>();
  for (const r of rows) totals.set(r.title_id, (totals.get(r.title_id) ?? 0) + 1);

  return MOODS.map(({ key }) => {
    const mine = rows.filter((r) => r.mood === key);

    const titles = new Map<number, MoodTitle & { latest: string }>();
    const months = new Map<string, number>();
    const genres = new Map<string, number>();
    for (const r of mine) {
      const t = titles.get(r.title_id);
      if (t) t.count++;
      else
        titles.set(r.title_id, {
          id: r.titles.id,
          type: r.titles.type,
          title: r.titles.title,
          year: r.titles.year,
          posterPath: r.titles.poster_path,
          count: 1,
          total: totals.get(r.title_id) ?? 1,
          latest: r.watched_at ?? r.created_at.slice(0, 10),
        });
      if (r.watched_at) months.set(r.watched_at.slice(0, 7), (months.get(r.watched_at.slice(0, 7)) ?? 0) + 1);
      for (const g of r.titles.genres ?? []) genres.set(g, (genres.get(g) ?? 0) + 1);
    }

    return {
      key,
      titleCount: titles.size,
      entryCount: mine.length,
      titles: [...titles.values()]
        .sort((a, b) => b.count - a.count || b.latest.localeCompare(a.latest))
        .map((t) => ({
          id: t.id,
          type: t.type,
          title: t.title,
          year: t.year,
          posterPath: t.posterPath,
          count: t.count,
          total: t.total,
        })),
      notes: mine
        .filter((r) => r.note)
        .slice(0, 5)
        .map((r) => ({
          id: r.id,
          titleId: r.title_id,
          title: r.titles.title,
          note: r.note!,
          date: r.watched_at,
          label: r.kind === "episode" ? `${r.titles.title} · ${r.season}×${r.episode}` : r.titles.title,
        })),
      topMonth: topOf(months),
      topGenre: topOf(genres),
    };
  });
}

/** The mood the page opens on: the one with the most entries (the first mood if none) */
export function defaultMood(summaries: MoodSummary[]): MoodKey {
  return [...summaries].sort((a, b) => b.entryCount - a.entryCount)[0]?.key ?? MOODS[0].key;
}
