import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SITE_TIMEZONE } from "@/lib/config";
import { todayIn } from "@/lib/dates";
import { newSeasonOf, type NewSeason } from "@/lib/series-status";
import { getTitleDetails, type Season } from "@/lib/tmdb";
import { logError } from "@/lib/log";

// Works with the signed-in client and the public (visitor) client alike
type Supabase = SupabaseClient;

export type ShowSummary = {
  titleId: number;
  tmdbId: number;
  title: string;
  posterPath: string | null;
  status: string;
  rating: number | null;
  /** The season I'm on (null when none is in progress) */
  currentSeason: number | null;
  currentSeasonStartedAt: string | null;
  /** Seasons I've finished, ascending */
  finishedSeasons: number[];
  /** From TMDB; null when TMDB is unreachable */
  seasons: Season[] | null;
  /** When the series last moved (for sorting) */
  lastActivity: string | null;
  /** A season that came out since I last watched, unless I waved it away */
  newSeason: NewSeason | null;
};

type ShowRow = {
  title_id: number;
  status: string;
  rating: number | null;
  current_season: number | null;
  current_season_started_at: string | null;
  started_at: string | null;
  dismissed_season: number | null;
  titles: { tmdb_id: number; title: string; poster_path: string | null };
};

type SeasonRow = { title_id: number; season: number; watched_at: string | null; created_at: string };

/**
 * Every tracked series with the seasons I've finished and the one I'm on.
 * TMDB lookups are cached, so this stays cheap.
 */
export async function getShows(supabase: Supabase, status?: string): Promise<ShowSummary[]> {
  let query = supabase
    .from("shows")
    .select(
      "title_id, status, rating, current_season, current_season_started_at, started_at, dismissed_season, titles(tmdb_id, title, poster_path)",
    );
  if (status) query = query.eq("status", status);

  const { data, error } = await query;
  if (error) throw error;
  const shows = (data ?? []) as unknown as ShowRow[];
  if (shows.length === 0) return [];

  const { data: seasonData, error: seasonError } = await supabase
    .from("watch_entries")
    .select("title_id, season, watched_at, created_at")
    .eq("kind", "season")
    .in("title_id", shows.map((s) => s.title_id));
  if (seasonError) throw seasonError;

  const finished = new Map<number, Set<number>>();
  const latest = new Map<number, string>();
  for (const e of (seasonData ?? []) as SeasonRow[]) {
    if (!finished.has(e.title_id)) finished.set(e.title_id, new Set());
    finished.get(e.title_id)!.add(e.season);
    const when = e.watched_at ?? e.created_at.slice(0, 10);
    if ((latest.get(e.title_id) ?? "") < when) latest.set(e.title_id, when);
  }

  const today = todayIn(SITE_TIMEZONE);
  const summaries = await Promise.all(
    shows.map(async (s): Promise<ShowSummary> => {
      let seasons: Season[] | null = null;
      try {
        seasons = (await getTitleDetails("tv", s.titles.tmdb_id)).seasons;
      } catch (error) {
        logError("shows", error);
      }
      const activity = [latest.get(s.title_id), s.current_season_started_at, s.started_at]
        .filter((d): d is string => Boolean(d))
        .sort()
        .at(-1);
      const finishedSeasons = [...(finished.get(s.title_id) ?? [])].sort((a, b) => a - b);
      return {
        titleId: s.title_id,
        tmdbId: s.titles.tmdb_id,
        title: s.titles.title,
        posterPath: s.titles.poster_path,
        status: s.status,
        rating: s.rating,
        currentSeason: s.current_season,
        currentSeasonStartedAt: s.current_season_started_at,
        finishedSeasons,
        seasons,
        lastActivity: activity ?? null,
        newSeason: seasons
          ? newSeasonOf({
              seasons,
              finished: finishedSeasons,
              current: s.current_season,
              dismissed: s.dismissed_season,
              lastActivity: activity ?? null,
              today,
            })
          : null,
      };
    }),
  );

  return summaries.sort((a, b) => (b.lastActivity ?? "").localeCompare(a.lastActivity ?? ""));
}
