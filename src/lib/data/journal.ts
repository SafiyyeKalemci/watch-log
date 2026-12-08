import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { SITE_TIMEZONE } from "@/lib/config";
import { todayIn } from "@/lib/dates";
import { buildJournal, heatmapStart, type Journal, type JournalEntry } from "@/lib/journal-build";
import { createPublicClient } from "@/lib/supabase/public";
import { getShows, type ShowSummary } from "./shows";
import { logError } from "@/lib/log";

export type { DayEntry, HeatDay, HeatWeek, Journal, JournalEntry, MoodCount } from "@/lib/journal-build";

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
      "id, title_id, kind, season, episode, watched_at, rating, mood, note, at_cinema, cinema_name, created_at, titles(title, poster_path)",
    )
    .gte("watched_at", heatmapStart(today))
    .lte("watched_at", today)
    .order("watched_at", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;

  let watching: ShowSummary[] = [];
  try {
    watching = await getShows(supabase, "watching");
  } catch (err) {
    logError("journal", err);
  }

  return buildJournal((data ?? []) as unknown as JournalEntry[], today, watching);
}
