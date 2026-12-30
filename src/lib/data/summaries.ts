import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { SITE_TIMEZONE } from "@/lib/config";
import { todayIn } from "@/lib/dates";
import { createPublicClient } from "@/lib/supabase/public";
import {
  addMonths,
  buildMonth,
  buildYear,
  type MonthSummary,
  type SummaryEntry,
  type SummaryShow,
  type YearSummary,
} from "@/lib/summary-build";
import { JOURNAL_TAG } from "./journal";
import { withLengths } from "./lengths";

export type { MonthSummary, YearSummary } from "@/lib/summary-build";

type Row = Omit<SummaryEntry, "episodes" | "minutes" | "titles"> & {
  titles: SummaryEntry["titles"] & { tmdb_id: number; runtime: number | null };
};

/** Dated entries from `from` up to (not including) `to`, oldest first */
async function entriesBetween(from: string, to: string): Promise<SummaryEntry[]> {
  const { data, error } = await createPublicClient()
    .from("watch_entries")
    .select(
      "id, title_id, kind, season, watched_at, rating, mood, note, long_note, at_cinema, cinema_name, created_at, titles(title, poster_path, type, genres, original_language, countries, tmdb_id, runtime)",
    )
    .gte("watched_at", from)
    .lt("watched_at", to)
    .order("watched_at", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return withLengths((data ?? []) as unknown as Row[]);
}

/** The first dated entry ever, so the arrows know where to stop */
async function earliestDate(): Promise<string | null> {
  const { data, error } = await createPublicClient()
    .from("watch_entries")
    .select("watched_at")
    .not("watched_at", "is", null)
    .order("watched_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.watched_at ?? null;
}

/** One month's page, cached and refreshed after every write */
export async function getMonthSummary(month: string): Promise<MonthSummary> {
  "use cache";
  cacheTag(JOURNAL_TAG);
  cacheLife("hours");

  const [entries, earliest] = await Promise.all([
    entriesBetween(`${month}-01`, `${addMonths(month, 1)}-01`),
    earliestDate(),
  ]);
  return buildMonth(entries, month, todayIn(SITE_TIMEZONE), earliest);
}

/** One year's wrap-up, cached and refreshed after every write */
export async function getYearSummary(year: number): Promise<YearSummary> {
  "use cache";
  cacheTag(JOURNAL_TAG);
  cacheLife("hours");

  const [entries, earliest, shows] = await Promise.all([
    entriesBetween(`${year}-01-01`, `${year + 1}-01-01`),
    earliestDate(),
    createPublicClient().from("shows").select("title_id, status, rating, finished_at, titles(title, poster_path)"),
  ]);
  if (shows.error) throw shows.error;
  return buildYear(entries, year, todayIn(SITE_TIMEZONE), earliest, (shows.data ?? []) as unknown as SummaryShow[]);
}
