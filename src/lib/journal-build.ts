/**
 * Pure logic behind the home page: turns a list of entries into the heatmap,
 * stats and monthly page. No database or framework code here, so it can be
 * unit-tested directly.
 */
import { addDays, monthShort, weekdayIndex } from "./dates";
import { shortDate } from "./format";
import { getMood, MOODS, type MoodKey } from "./moods";
import { groupSeasonEntries, seasonsLabel, type Grouped } from "./seasons";
import type { ShowSummary } from "./data/shows";

export const HEATMAP_WEEKS = 26;

export type JournalEntry = {
  id: number;
  title_id: number;
  kind: "movie" | "season";
  season: number | null;
  watched_at: string;
  rating: number | null;
  mood: MoodKey | null;
  note: string | null;
  at_cinema: boolean;
  cinema_name: string | null;
  created_at: string;
  titles: { title: string; poster_path: string | null };
  /** Episodes in a finished season (null for films or when TMDB is unknown) */
  episodes: number | null;
  /** Film runtime or a season's total runtime (null when unknown) */
  minutes: number | null;
};

/** One line of the journal: a film, or seasons finished together */
export type JournalItem = Grouped<JournalEntry>;

/** What the day panel under the heatmap shows for one entry */
export type DayEntry = {
  id: number;
  titleId: number;
  title: string;
  posterPath: string | null;
  kind: "movie" | "season";
  /** Finished seasons in this line (empty for films) */
  seasons: number[];
  rating: number | null;
  mood: MoodKey | null;
  note: string | null;
  atCinema: boolean;
};

export type HeatDay = {
  date: string;
  /** future: not yet; empty: nothing watched; watched: no mood picked */
  state: "future" | "empty" | "watched" | "mood";
  mood: MoodKey | null;
  tooltip: string;
  entries: DayEntry[];
};

export type HeatWeek = { label: string; days: HeatDay[] };

export type MoodCount = { key: MoodKey; label: string; bg: string; fg: string; count: number };

export type Journal = {
  today: string;
  /** The day the heatmap opens on: today, or the latest day with an entry */
  selectedDay: string;
  heatmap: HeatWeek[];
  stats: Totals & { days: number };
  recent: JournalItem[];
  month: Totals & { name: string; days: number; moods: MoodCount[] };
  watching: ShowSummary[];
};

export type Totals = {
  films: number;
  seasons: number;
  episodes: number;
  /** Rounded; films and seasons with an unknown runtime count as zero */
  hours: number;
};

/** Films, finished seasons, their episodes and the time it all took */
export function totals(entries: JournalEntry[]): Totals {
  const minutes = entries.reduce((sum, e) => sum + (e.minutes ?? 0), 0);
  return {
    films: entries.filter((e) => e.kind === "movie").length,
    seasons: entries.filter((e) => e.kind === "season").length,
    episodes: entries.reduce((sum, e) => sum + (e.kind === "season" ? (e.episodes ?? 0) : 0), 0),
    hours: Math.round(minutes / 60),
  };
}

/** First day (a Monday) of the heatmap that ends with the week of `today` */
export function heatmapStart(today: string): string {
  const thisMonday = addDays(today, -weekdayIndex(today));
  return addDays(thisMonday, -(HEATMAP_WEEKS - 1) * 7);
}

/** Moods sorted by how often they appear, most common first */
export function countMoods(entries: { mood: MoodKey | null }[]): MoodCount[] {
  return MOODS.map((m) => ({ ...m, count: entries.filter((e) => e.mood === m.key).length }))
    .filter((m) => m.count > 0)
    .sort((a, b) => b.count - a.count);
}

function itemLabel(e: JournalItem): string {
  return e.kind === "season" ? `${e.titles.title} (${seasonsLabel(e.seasons)})` : e.titles.title;
}

function toDayEntry(e: JournalItem): DayEntry {
  return {
    id: e.id,
    titleId: e.title_id,
    title: e.titles.title,
    posterPath: e.titles.poster_path,
    kind: e.kind,
    seasons: e.seasons,
    rating: e.rating,
    mood: e.mood,
    note: e.note,
    atCinema: e.at_cinema,
  };
}

/**
 * @param entries dated entries from heatmapStart(today) to today,
 *                oldest first (by watched_at, then created_at)
 */
export function buildJournal(entries: JournalEntry[], today: string, watching: ShowSummary[]): Journal {
  const start = heatmapStart(today);

  const byDay = new Map<string, JournalEntry[]>();
  for (const e of entries) {
    if (!byDay.has(e.watched_at)) byDay.set(e.watched_at, []);
    byDay.get(e.watched_at)!.push(e);
  }

  // Heatmap: a day takes the mood of its latest entry that has one
  const heatmap: HeatWeek[] = [];
  let lastMonth = "";
  for (let w = 0; w < HEATMAP_WEEKS; w++) {
    const days: HeatDay[] = [];
    for (let d = 0; d < 7; d++) {
      const date = addDays(start, w * 7 + d);
      const dayEntries = byDay.get(date) ?? [];
      const mood = [...dayEntries].reverse().find((e) => e.mood)?.mood ?? null;
      const items = groupSeasonEntries(dayEntries);
      days.push({
        date,
        state: date > today ? "future" : dayEntries.length === 0 ? "empty" : mood ? "mood" : "watched",
        mood,
        tooltip:
          date > today
            ? shortDate(date)
            : dayEntries.length === 0
              ? `${shortDate(date)} · izlenmedi`
              : `${shortDate(date)}${mood ? ` · ${getMood(mood)?.label}` : ""} · ${items.map(itemLabel).join(", ")}`,
        entries: items.map(toDayEntry),
      });
    }
    const month = monthShort(days[0].date);
    heatmap.push({ label: month !== lastMonth ? month : "", days });
    lastMonth = month;
  }

  const monthEntries = entries.filter((e) => e.watched_at.startsWith(today.slice(0, 7)));
  const weekAgo = addDays(today, -6);
  const latestDay = entries.at(-1)?.watched_at;

  return {
    today,
    selectedDay: byDay.has(today) || !latestDay ? today : latestDay,
    heatmap,
    stats: { ...totals(entries), days: byDay.size },
    recent: groupSeasonEntries(entries.filter((e) => e.watched_at >= weekAgo).reverse()),
    month: {
      name: new Intl.DateTimeFormat("tr-TR", { month: "long", timeZone: "UTC" }).format(
        new Date(`${today}T00:00:00Z`),
      ),
      ...totals(monthEntries),
      days: new Set(monthEntries.map((e) => e.watched_at)).size,
      moods: countMoods(monthEntries),
    },
    watching,
  };
}
