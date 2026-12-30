import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { SITE_TIMEZONE } from "@/lib/config";
import { todayIn } from "@/lib/dates";
import { buildJournal, heatmapStart, type Journal, type JournalEntry } from "@/lib/journal-build";
import { createPublicClient } from "@/lib/supabase/public";
import { withLengths } from "./lengths";
import { getShows, type ShowSummary } from "./shows";
import { logError } from "@/lib/log";

export type { DayEntry, HeatDay, HeatWeek, Journal, JournalEntry, JournalItem, MoodCount } from "@/lib/journal-build";

type Row = Omit<JournalEntry, "episodes" | "minutes" | "titles"> & {
  titles: JournalEntry["titles"] & { tmdb_id: number; runtime: number | null };
};

/** Tag on every cached public read; server actions refresh it after a write */
export const JOURNAL_TAG = "journal";

/**
 * Everything the home page shows, in one cached read.
 * Refreshed hourly (so "today" moves on) and right after any write.
 */
export async function getJournal(): Promise<Journal> {
  "use cache";
  cacheTag(JOURNAL_TAG);
  cacheLife("hours");

  const today = todayIn(SITE_TIMEZONE);
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("watch_entries")
    .select(
      "id, title_id, kind, season, watched_at, rating, mood, note, long_note, at_cinema, cinema_name, created_at, titles(title, poster_path, tmdb_id, runtime)",
    )
    .gte("watched_at", heatmapStart(today))
    .lte("watched_at", today)
    .order("watched_at", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;

  // "Şu sıralar": what I'm watching, plus any series with a new season out (those first)
  let watching: ShowSummary[] = [];
  try {
    const shows = await getShows(supabase);
    watching = [...shows.filter((s) => s.newSeason), ...shows.filter((s) => !s.newSeason && s.status === "watching")];
  } catch (err) {
    logError("journal", err);
    // Don't keep a page without its series for an hour: try again in a minute
    cacheLife("minutes");
  }

  const entries = await withLengths((data ?? []) as unknown as Row[]);
  return buildJournal(entries, today, watching);
}
