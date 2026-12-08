import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { buildMoods, type MoodRow, type MoodSummary } from "@/lib/moods-build";
import { createPublicClient } from "@/lib/supabase/public";
import { JOURNAL_TAG } from "./journal";

/** Everything the moods page shows, read as a visitor and cached */
export async function getMoods(): Promise<MoodSummary[]> {
  "use cache";
  cacheTag(JOURNAL_TAG);
  cacheLife("hours");

  const { data, error } = await createPublicClient()
    .from("watch_entries")
    .select(
      "id, title_id, kind, season, episode, watched_at, mood, note, created_at, titles(id, type, title, year, poster_path, genres)",
    )
    .order("watched_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) throw error;

  return buildMoods((data ?? []) as unknown as MoodRow[]);
}
