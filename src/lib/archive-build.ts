/**
 * Pure logic behind the archive: one item per title from all entries,
 * plus the filters and sorting the archive page applies.
 */
import { MOODS, type MoodKey } from "./moods";

export type TitleType = "movie" | "tv";

export type ArchiveItem = {
  id: number;
  type: TitleType;
  title: string;
  year: number | null;
  posterPath: string | null;
  /** Films: latest rating; series: overall rating */
  rating: number | null;
  /** The mood this title left most often */
  topMood: MoodKey | null;
  /** Every mood it left, most common first */
  moods: MoodKey[];
  /** Years I watched it in */
  watchedYears: number[];
  /** Latest watch date (or log date for undated entries), for sorting */
  lastActivity: string;
  entryCount: number;
  /** Series only: watching, completed, on_hold, dropped */
  status: string | null;
  /** Series only: the season in progress */
  currentSeason: number | null;
};

export type ArchiveRow = {
  title_id: number;
  watched_at: string | null;
  rating: number | null;
  mood: MoodKey | null;
  created_at: string;
  titles: { id: number; type: TitleType; title: string; year: number | null; poster_path: string | null };
};

export type ArchiveShow = {
  title_id: number;
  status: string;
  rating: number | null;
  current_season: number | null;
  started_at: string | null;
  titles: ArchiveRow["titles"];
};

type Building = ArchiveItem & { moodCounts: Map<MoodKey, number> };

function newItem(titles: ArchiveRow["titles"]): Building {
  return {
    id: titles.id,
    type: titles.type,
    title: titles.title,
    year: titles.year,
    posterPath: titles.poster_path,
    rating: null,
    topMood: null,
    moods: [],
    watchedYears: [],
    lastActivity: "",
    entryCount: 0,
    status: null,
    currentSeason: null,
    moodCounts: new Map(),
  };
}

/**
 * @param rows  every entry, oldest first (undated ones first)
 * @param shows every tracked series, so one started but with no season
 *              finished yet still shows up
 */
export function buildArchive(rows: ArchiveRow[], shows: ArchiveShow[]): ArchiveItem[] {
  const items = new Map<number, Building>();

  for (const e of rows) {
    let item = items.get(e.title_id);
    if (!item) {
      item = newItem(e.titles);
      items.set(e.title_id, item);
    }
    item.entryCount++;
    // Rows come oldest first, so the last rating seen is the latest one
    if (e.rating) item.rating = e.rating;
    if (e.mood) item.moodCounts.set(e.mood, (item.moodCounts.get(e.mood) ?? 0) + 1);
    if (e.watched_at) {
      const year = Number(e.watched_at.slice(0, 4));
      if (!item.watchedYears.includes(year)) item.watchedYears.push(year);
    }
    const activity = e.watched_at ?? e.created_at.slice(0, 10);
    if (activity > item.lastActivity) item.lastActivity = activity;
  }

  for (const s of shows) {
    let item = items.get(s.title_id);
    if (!item) {
      item = newItem(s.titles);
      item.lastActivity = s.started_at ?? "";
      items.set(s.title_id, item);
    }
    item.rating = s.rating;
    item.status = s.status;
    item.currentSeason = s.status === "completed" ? null : s.current_season;
  }

  return [...items.values()].map(({ moodCounts, ...item }) => {
    // Most common first; ties keep the palette order
    const ranked = MOODS.map((m) => m.key)
      .filter((k) => moodCounts.has(k))
      .sort((a, b) => moodCounts.get(b)! - moodCounts.get(a)!);
    return {
      ...item,
      topMood: ranked[0] ?? null,
      moods: ranked,
    };
  });
}

// --- Filters ---------------------------------------------------------------

export type ArchiveFilters = {
  type: "all" | "movie" | "tv";
  mood: MoodKey | null;
  year: number | null;
  sort: "recent" | "rating" | "title";
};

type Query = Record<string, string | string[] | undefined>;

/** Reads filters from the URL; anything invalid falls back to the default */
export function readFilters(query: Query): ArchiveFilters {
  const one = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : null);
  const type = one("type");
  const sort = one("sort");
  const year = Number(one("year"));
  const mood = one("mood");
  return {
    type: type === "movie" || type === "tv" ? type : "all",
    mood: MOODS.find((m) => m.key === mood)?.key ?? null,
    year: Number.isInteger(year) && year > 1900 ? year : null,
    sort: sort === "rating" || sort === "title" ? sort : "recent",
  };
}

/** Link to the archive with some filters changed; defaults are left out of the URL */
export function hrefWith(filters: ArchiveFilters, change: Partial<ArchiveFilters>): string {
  const next = { ...filters, ...change };
  const params = new URLSearchParams();
  if (next.type !== "all") params.set("type", next.type);
  if (next.mood) params.set("mood", next.mood);
  if (next.year) params.set("year", String(next.year));
  if (next.sort !== "recent") params.set("sort", next.sort);
  const qs = params.toString();
  return qs ? `/archive?${qs}` : "/archive";
}

export function isFiltered(filters: ArchiveFilters): boolean {
  return filters.type !== "all" || filters.mood !== null || filters.year !== null;
}

/** Every year with at least one dated entry, newest first */
export function archiveYears(items: ArchiveItem[]): number[] {
  return [...new Set(items.flatMap((i) => i.watchedYears))].sort((a, b) => b - a);
}

export function applyFilters(items: ArchiveItem[], filters: ArchiveFilters): ArchiveItem[] {
  return items
    .filter((i) => filters.type === "all" || i.type === filters.type)
    .filter((i) => !filters.mood || i.moods.includes(filters.mood))
    .filter((i) => !filters.year || i.watchedYears.includes(filters.year))
    .sort((a, b) =>
      filters.sort === "title"
        ? a.title.localeCompare(b.title, "tr")
        : filters.sort === "rating"
          ? (b.rating ?? 0) - (a.rating ?? 0) || b.lastActivity.localeCompare(a.lastActivity)
          : b.lastActivity.localeCompare(a.lastActivity),
    );
}
