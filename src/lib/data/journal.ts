import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { SITE_TIMEZONE } from "@/lib/config";
import { addDays, monthShort, todayIn, weekdayIndex } from "@/lib/dates";
import { shortDate } from "@/lib/format";
import { getMood, MOODS, type MoodKey } from "@/lib/moods";
import { createPublicClient } from "@/lib/supabase/public";
import { getShows, type ShowSummary } from "./shows";

/** Tag on every cached public read; server actions refresh it after a write */
export const JOURNAL_TAG = "journal";

const HEATMAP_WEEKS = 26;

export type JournalEntry = {
  id: number;
  title_id: number;
  kind: "movie" | "episode";
  season: number | null;
  episode: number | null;
  watched_at: string;
  rating: number | null;
  mood: MoodKey | null;
  note: string | null;
  at_cinema: boolean;
  cinema_name: string | null;
  created_at: string;
  titles: { title: string; poster_path: string | null };
};

/** What the day panel under the heatmap shows for one entry */
export type DayEntry = {
  id: number;
  titleId: number;
  title: string;
  posterPath: string | null;
  kind: "movie" | "episode";
  season: number | null;
  episode: number | null;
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
  stats: { days: number; episodes: number; films: number; longestStreak: number };
  recent: JournalEntry[];
  month: {
    name: string;
    episodes: number;
    films: number;
    days: number;
    moods: MoodCount[];
  };
  watching: ShowSummary[];
};

function countMoods(entries: JournalEntry[]): MoodCount[] {
  return MOODS.map((m) => ({ ...m, count: entries.filter((e) => e.mood === m.key).length }))
    .filter((m) => m.count > 0)
    .sort((a, b) => b.count - a.count);
}

function entryLabel(e: JournalEntry): string {
  return e.kind === "episode" ? `${e.titles.title} (${e.season}×${e.episode})` : e.titles.title;
}

/**
 * Everything the home page shows, in one cached read.
 * Refreshed hourly (so "today" moves on) and right after any write.
 */
export async function getJournal(): Promise<Journal> {
  "use cache";
  cacheTag(JOURNAL_TAG);
  cacheLife("hours");

  const today = todayIn(SITE_TIMEZONE);
  const thisMonday = addDays(today, -weekdayIndex(today));
  const start = addDays(thisMonday, -(HEATMAP_WEEKS - 1) * 7);

  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("watch_entries")
    .select(
      "id, title_id, kind, season, episode, watched_at, rating, mood, note, at_cinema, cinema_name, created_at, titles(title, poster_path)",
    )
    .gte("watched_at", start)
    .lte("watched_at", today)
    .order("watched_at", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  const entries = (data ?? []) as unknown as JournalEntry[];

  // Group by day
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
      const titles = dayEntries.map(entryLabel).join(", ");
      days.push({
        date,
        state: date > today ? "future" : dayEntries.length === 0 ? "empty" : mood ? "mood" : "watched",
        mood,
        tooltip:
          date > today
            ? shortDate(date)
            : dayEntries.length === 0
              ? `${shortDate(date)} · izlenmedi`
              : `${shortDate(date)}${mood ? ` · ${getMood(mood)?.label}` : ""} · ${titles}`,
        entries: dayEntries.map((e) => ({
          id: e.id,
          titleId: e.title_id,
          title: e.titles.title,
          posterPath: e.titles.poster_path,
          kind: e.kind,
          season: e.season,
          episode: e.episode,
          rating: e.rating,
          mood: e.mood,
          note: e.note,
          atCinema: e.at_cinema,
        })),
      });
    }
    const month = monthShort(days[0].date);
    heatmap.push({ label: month !== lastMonth ? month : "", days });
    lastMonth = month;
  }

  // Longest run of consecutive days with something watched
  let longestStreak = 0;
  let streak = 0;
  for (let date = start; date <= today; date = addDays(date, 1)) {
    streak = byDay.has(date) ? streak + 1 : 0;
    longestStreak = Math.max(longestStreak, streak);
  }

  const monthPrefix = today.slice(0, 7);
  const monthEntries = entries.filter((e) => e.watched_at.startsWith(monthPrefix));
  const weekAgo = addDays(today, -6);

  let watching: ShowSummary[] = [];
  try {
    watching = await getShows(supabase, "watching");
  } catch (err) {
    console.error(err);
  }

  const latestDay = entries.at(-1)?.watched_at;

  return {
    today,
    selectedDay: byDay.has(today) || !latestDay ? today : latestDay,
    heatmap,
    stats: {
      days: byDay.size,
      episodes: entries.filter((e) => e.kind === "episode").length,
      films: entries.filter((e) => e.kind === "movie").length,
      longestStreak,
    },
    recent: entries.filter((e) => e.watched_at >= weekAgo).reverse(),
    month: {
      name: new Intl.DateTimeFormat("tr-TR", { month: "long", timeZone: "UTC" }).format(
        new Date(`${today}T00:00:00Z`),
      ),
      episodes: monthEntries.filter((e) => e.kind === "episode").length,
      films: monthEntries.filter((e) => e.kind === "movie").length,
      days: new Set(monthEntries.map((e) => e.watched_at)).size,
      moods: countMoods(monthEntries),
    },
    watching,
  };
}
