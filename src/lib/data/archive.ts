import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { MOODS, type MoodKey } from "@/lib/moods";
import { createPublicClient } from "@/lib/supabase/public";
import type { TitleType } from "@/lib/tmdb";
import { JOURNAL_TAG } from "./journal";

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
  moods: MoodKey[];
  /** Years I watched it in */
  watchedYears: number[];
  /** Latest watch date (or log time for undated entries), for sorting */
  lastActivity: string;
  entryCount: number;
};

type Row = {
  title_id: number;
  watched_at: string | null;
  rating: number | null;
  mood: MoodKey | null;
  created_at: string;
  titles: { id: number; type: TitleType; title: string; year: number | null; poster_path: string | null };
};

/** Every title I've logged, with what the archive filters and sorts on. Cached. */
export async function getArchive(): Promise<ArchiveItem[]> {
  "use cache";
  cacheTag(JOURNAL_TAG);
  cacheLife("hours");

  const supabase = createPublicClient();
  const [entries, shows] = await Promise.all([
    supabase
      .from("watch_entries")
      .select("title_id, watched_at, rating, mood, created_at, titles(id, type, title, year, poster_path)")
      .order("watched_at", { ascending: true, nullsFirst: true })
      .order("created_at", { ascending: true }),
    supabase.from("shows").select("title_id, rating"),
  ]);
  if (entries.error) throw entries.error;
  if (shows.error) throw shows.error;

  const showRating = new Map((shows.data ?? []).map((s) => [s.title_id as number, s.rating as number | null]));
  const items = new Map<number, ArchiveItem & { moodCounts: Map<MoodKey, number> }>();

  for (const e of (entries.data ?? []) as unknown as Row[]) {
    let item = items.get(e.title_id);
    if (!item) {
      item = {
        id: e.titles.id,
        type: e.titles.type,
        title: e.titles.title,
        year: e.titles.year,
        posterPath: e.titles.poster_path,
        rating: null,
        topMood: null,
        moods: [],
        watchedYears: [],
        lastActivity: "",
        entryCount: 0,
        moodCounts: new Map(),
      };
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

  return [...items.values()].map(({ moodCounts, ...item }) => {
    const ranked = MOODS.map((m) => m.key)
      .filter((k) => moodCounts.has(k))
      .sort((a, b) => moodCounts.get(b)! - moodCounts.get(a)!);
    return {
      ...item,
      rating: item.type === "tv" ? (showRating.get(item.id) ?? null) : item.rating,
      topMood: ranked[0] ?? null,
      moods: ranked,
    };
  });
}
