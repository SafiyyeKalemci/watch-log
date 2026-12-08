import "server-only";
import { cacheLife } from "next/cache";

/**
 * Thin TMDB client. Runs on the server only, so the access token never
 * reaches the browser. Responses are cached with "use cache": film data
 * rarely changes and this keeps us well inside TMDB's rate limits.
 */

const API_URL = "https://api.themoviedb.org/3";
const LANGUAGE = "tr-TR";

export type TitleType = "movie" | "tv";

export type SearchResult = {
  tmdbId: number;
  type: TitleType;
  title: string;
  originalTitle: string;
  year: number | null;
  posterPath: string | null;
};

export type Season = { number: number; name: string; episodeCount: number };

export type TitleDetails = SearchResult & {
  genres: string[];
  /** Minutes; for series, the typical episode length (often unknown) */
  runtime: number | null;
  overview: string;
  /** Only for series; specials (season 0) are left out */
  seasons: Season[];
  /** Series creators (empty for films) */
  createdBy: string[];
};

export type Credits = {
  directors: string[];
  cast: { name: string; character: string; profilePath: string | null }[];
};

type RawTitle = {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  overview?: string;
  genres?: { name: string }[];
  runtime?: number | null;
  episode_run_time?: number[];
  seasons?: { season_number: number; name: string; episode_count: number }[];
  created_by?: { name: string }[];
};

async function tmdb<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) throw new Error("TMDB_READ_ACCESS_TOKEN is not set");

  const url = new URL(API_URL + path);
  url.searchParams.set("language", LANGUAGE);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`TMDB responded ${res.status} for ${path}`);
  return (await res.json()) as T;
}

function yearOf(date?: string): number | null {
  const year = Number(date?.slice(0, 4));
  return Number.isFinite(year) && year > 0 ? year : null;
}

function toSearchResult(raw: RawTitle, type: TitleType): SearchResult {
  return {
    tmdbId: raw.id,
    type,
    title: raw.title ?? raw.name ?? "",
    originalTitle: raw.original_title ?? raw.original_name ?? "",
    year: yearOf(raw.release_date ?? raw.first_air_date),
    posterPath: raw.poster_path ?? null,
  };
}

/** Films and series matching the query (people are left out). */
export async function searchTitles(query: string): Promise<SearchResult[]> {
  "use cache";
  cacheLife("hours");

  const data = await tmdb<{ results: RawTitle[] }>("/search/multi", {
    query,
    include_adult: "false",
  });

  return data.results
    .filter((r) => r.media_type === "movie" || r.media_type === "tv")
    .slice(0, 10)
    .map((r) => toSearchResult(r, r.media_type as TitleType));
}

export async function getTitleDetails(type: TitleType, tmdbId: number): Promise<TitleDetails> {
  "use cache";
  cacheLife("days");

  const raw = await tmdb<RawTitle>(`/${type}/${tmdbId}`);

  return {
    ...toSearchResult(raw, type),
    genres: (raw.genres ?? []).map((g) => g.name),
    runtime: type === "movie" ? raw.runtime ?? null : raw.episode_run_time?.[0] ?? null,
    overview: raw.overview ?? "",
    seasons:
      type === "tv"
        ? (raw.seasons ?? [])
            .filter((s) => s.season_number > 0 && s.episode_count > 0)
            .map((s) => ({ number: s.season_number, name: s.name, episodeCount: s.episode_count }))
        : [],
    createdBy: (raw.created_by ?? []).map((c) => c.name),
  };
}

/** Directors and the first few cast members */
export async function getCredits(type: TitleType, tmdbId: number): Promise<Credits> {
  "use cache";
  cacheLife("days");

  const raw = await tmdb<{
    cast?: { name: string; character?: string; profile_path?: string | null }[];
    crew?: { name: string; job?: string }[];
  }>(`/${type}/${tmdbId}/credits`);

  return {
    directors: (raw.crew ?? []).filter((c) => c.job === "Director").map((c) => c.name).slice(0, 3),
    cast: (raw.cast ?? []).slice(0, 6).map((c) => ({
      name: c.name,
      character: c.character ?? "",
      profilePath: c.profile_path ?? null,
    })),
  };
}

/** The episode after the furthest one watched (null when the series is done). */
export function nextEpisode(
  seasons: Season[],
  last: { season: number; episode: number } | null,
): { season: number; episode: number } | null {
  if (seasons.length === 0) return null;
  if (!last) return { season: seasons[0].number, episode: 1 };

  const current = seasons.find((s) => s.number === last.season);
  if (current && last.episode < current.episodeCount) {
    return { season: last.season, episode: last.episode + 1 };
  }
  const following = seasons.find((s) => s.number > last.season);
  return following ? { season: following.number, episode: 1 } : null;
}
