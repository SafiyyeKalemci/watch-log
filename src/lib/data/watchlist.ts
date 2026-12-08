import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { JOURNAL_TAG } from "./journal";

export type WatchlistItem = {
  id: number;
  note: string | null;
  is_priority: boolean;
  added_at: string;
  titles: { id: number; type: "movie" | "tv"; title: string; year: number | null; poster_path: string | null };
};

/** The public watchlist: priority items first, then newest. Cached. */
export async function getWatchlist(): Promise<WatchlistItem[]> {
  "use cache";
  cacheTag(JOURNAL_TAG);
  cacheLife("hours");

  const { data, error } = await createPublicClient()
    .from("watchlist")
    .select("id, note, is_priority, added_at, titles(id, type, title, year, poster_path)")
    .order("is_priority", { ascending: false })
    .order("added_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as WatchlistItem[];
}
