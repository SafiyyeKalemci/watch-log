import "server-only";
import { getSeasonLength } from "@/lib/tmdb";
import { logError } from "@/lib/log";

type LengthRow = {
  kind: "movie" | "season";
  season: number | null;
  titles: { tmdb_id: number; runtime: number | null };
};

export type Length = { episodes: number | null; minutes: number | null };

/**
 * Adds how long each entry took: a film's runtime, or a season's episode
 * count and total runtime from TMDB (cached for days). Unknown stays null.
 */
export async function withLengths<T extends LengthRow>(rows: T[]): Promise<(T & Length)[]> {
  const seasons = new Map<string, Promise<Length>>();
  for (const r of rows) {
    if (r.kind !== "season" || r.season === null) continue;
    const key = `${r.titles.tmdb_id}:${r.season}`;
    if (!seasons.has(key)) {
      seasons.set(
        key,
        getSeasonLength(r.titles.tmdb_id, r.season).catch((error) => {
          logError("lengths", error);
          return { episodes: null, minutes: null };
        }),
      );
    }
  }

  return Promise.all(
    rows.map(async (r) =>
      r.kind === "season" && r.season !== null
        ? { ...r, ...(await seasons.get(`${r.titles.tmdb_id}:${r.season}`)!) }
        : { ...r, episodes: null, minutes: r.titles.runtime },
    ),
  );
}
