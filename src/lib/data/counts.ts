import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { JOURNAL_TAG } from "./journal";
import { withLengths } from "./lengths";

export type Counts = { films: number; seasons: number; episodes: number };

/** How much is in the log: distinct films, finished seasons and their episodes. Cached. */
export async function getCounts(): Promise<Counts> {
  "use cache";
  cacheTag(JOURNAL_TAG);
  cacheLife("hours");

  const { data, error } = await createPublicClient()
    .from("watch_entries")
    .select("title_id, kind, season, titles(tmdb_id, runtime)");
  if (error) throw error;
  type Row = {
    title_id: number;
    kind: "movie" | "season";
    season: number | null;
    titles: { tmdb_id: number; runtime: number | null };
  };
  const rows = await withLengths((data ?? []) as unknown as Row[]);
  const seasons = rows.filter((r) => r.kind === "season");
  return {
    films: new Set(rows.filter((r) => r.kind === "movie").map((r) => r.title_id)).size,
    seasons: seasons.length,
    episodes: seasons.reduce((sum, r) => sum + (r.episodes ?? 0), 0),
  };
}
