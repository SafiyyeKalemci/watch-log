import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { MoodKey } from "@/lib/moods";
import { JOURNAL_TAG } from "./journal";

export type WatchlistItem = {
  id: number;
  note: string | null;
  is_priority: boolean;
  added_at: string;
  titles: { id: number; type: "movie" | "tv"; title: string; year: number | null; poster_path: string | null };
};

export type WatchList = {
  id: number;
  name: string;
  description: string | null;
  color: MoodKey | null;
  is_default: boolean;
  /** Priority items first, then newest */
  items: WatchlistItem[];
};

/** Starred first, then the newest */
export function sortItems<T extends { is_priority: boolean; added_at: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => Number(b.is_priority) - Number(a.is_priority) || b.added_at.localeCompare(a.added_at));
}

/**
 * The public lists with what's on them, read as a visitor: private lists
 * never come back (RLS). The general list first, then oldest first. Cached.
 */
export async function getPublicLists(): Promise<WatchList[]> {
  "use cache";
  cacheTag(JOURNAL_TAG);
  cacheLife("hours");

  const { data, error } = await createPublicClient()
    .from("lists")
    .select(
      "id, name, description, color, is_default, created_at, watchlist(id, note, is_priority, added_at, titles(id, type, title, year, poster_path))",
    )
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true });
  if (error) throw error;

  type Row = Omit<WatchList, "items"> & { watchlist: WatchlistItem[] };
  return ((data ?? []) as unknown as Row[]).map(({ watchlist, ...list }) => ({
    ...list,
    items: sortItems(watchlist ?? []),
  }));
}
