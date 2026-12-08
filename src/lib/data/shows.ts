import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getTitleDetails, nextEpisode, type Season } from "@/lib/tmdb";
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
  /** Distinct episodes logged */
  watchedEpisodes: number;
  /** From TMDB; null when TMDB is unreachable */
  totalEpisodes: number | null;
  next: { season: number; episode: number } | null;
  /** When the series was last logged (for sorting) */
  lastActivity: string | null;
};

type ShowRow = {
  title_id: number;
  status: string;
  rating: number | null;
  titles: { tmdb_id: number; title: string; poster_path: string | null };
};

type EpisodeRow = { title_id: number; season: number; episode: number; created_at: string };

/**
 * Every tracked series with its progress and next episode.
 * TMDB lookups are cached, so this stays cheap.
 */
export async function getShows(supabase: Supabase, status?: string): Promise<ShowSummary[]> {
  let query = supabase
    .from("shows")
    .select("title_id, status, rating, titles(tmdb_id, title, poster_path)");
  if (status) query = query.eq("status", status);

  const { data, error } = await query;
  if (error) throw error;
  const shows = (data ?? []) as unknown as ShowRow[];
  if (shows.length === 0) return [];

  const { data: episodeData, error: episodeError } = await supabase
    .from("watch_entries")
    .select("title_id, season, episode, created_at")
    .eq("kind", "episode")
    .in("title_id", shows.map((s) => s.title_id))
    .order("season", { ascending: false })
    .order("episode", { ascending: false });
  if (episodeError) throw episodeError;
  const episodes = (episodeData ?? []) as EpisodeRow[];

  const furthest = new Map<number, { season: number; episode: number }>();
  const distinct = new Map<number, Set<string>>();
  const latest = new Map<number, string>();
  for (const e of episodes) {
    if (!furthest.has(e.title_id)) furthest.set(e.title_id, { season: e.season, episode: e.episode });
    if (!distinct.has(e.title_id)) distinct.set(e.title_id, new Set());
    distinct.get(e.title_id)!.add(`${e.season}x${e.episode}`);
    if ((latest.get(e.title_id) ?? "") < e.created_at) latest.set(e.title_id, e.created_at);
  }

  const summaries = await Promise.all(
    shows.map(async (s): Promise<ShowSummary> => {
      let seasons: Season[] | null = null;
      try {
        seasons = (await getTitleDetails("tv", s.titles.tmdb_id)).seasons;
      } catch (error) {
        logError("shows", error);
      }
      return {
        titleId: s.title_id,
        tmdbId: s.titles.tmdb_id,
        title: s.titles.title,
        posterPath: s.titles.poster_path,
        status: s.status,
        rating: s.rating,
        watchedEpisodes: distinct.get(s.title_id)?.size ?? 0,
        totalEpisodes: seasons ? seasons.reduce((sum, x) => sum + x.episodeCount, 0) : null,
        next: seasons ? nextEpisode(seasons, furthest.get(s.title_id) ?? null) : null,
        lastActivity: latest.get(s.title_id) ?? null,
      };
    }),
  );

  return summaries.sort((a, b) => (b.lastActivity ?? "").localeCompare(a.lastActivity ?? ""));
}
