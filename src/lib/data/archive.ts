import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { buildArchive, type ArchiveItem, type ArchiveRow, type ArchiveShow } from "@/lib/archive-build";
import { createPublicClient } from "@/lib/supabase/public";
import { JOURNAL_TAG } from "./journal";

export type { ArchiveItem } from "@/lib/archive-build";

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
    supabase
      .from("shows")
      .select("title_id, status, rating, current_season, started_at, titles(id, type, title, year, poster_path)"),
  ]);
  if (entries.error) throw entries.error;
  if (shows.error) throw shows.error;

  return buildArchive((entries.data ?? []) as unknown as ArchiveRow[], (shows.data ?? []) as unknown as ArchiveShow[]);
}
