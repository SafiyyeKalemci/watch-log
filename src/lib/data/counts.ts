import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { JOURNAL_TAG } from "./journal";

export type Counts = { films: number; episodes: number };

/** How much is in the log: distinct films watched and episodes logged. Cached. */
export async function getCounts(): Promise<Counts> {
  "use cache";
  cacheTag(JOURNAL_TAG);
  cacheLife("hours");

  const { data, error } = await createPublicClient().from("watch_entries").select("title_id, kind");
  if (error) throw error;
  const rows = (data ?? []) as { title_id: number; kind: "movie" | "episode" }[];
  return {
    films: new Set(rows.filter((r) => r.kind === "movie").map((r) => r.title_id)).size,
    episodes: rows.filter((r) => r.kind === "episode").length,
  };
}
