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

import { pickDisplayTitle, pickLogo, pickPoster, type RawLogo, type RawPoster, type RawTranslation } from "./display-title";
import { SITE_TIMEZONE } from "./config";
import { todayIn } from "./dates";
import { seasonMinutes, type Season } from "./seasons";
import { splitSeasons, toAirStatus, type AirStatus, type RawSeason, type UpcomingSeason } from "./series-status";
import { pickTrailer, type RawVideo } from "./videos";

export type { Season } from "./seasons";

export type TitleDetails = SearchResult & {
  genres: string[];
  /** Minutes; for series, the typical episode length (often unknown) */
  runtime: number | null;
  overview: string;
  /** Only for series: the seasons already out; specials (season 0) are left out */
  seasons: Season[];
  /** Only for series: still airing, ended, ...; null for films or when TMDB doesn't say */
  airStatus: AirStatus | null;
  /** Only for series: the next season, once TMDB knows about it */
  upcomingSeason: UpcomingSeason | null;
  /** Series creators (empty for films) */
  createdBy: string[];
  /** YouTube key of the best trailer, if any */
  trailerKey: string | null;
  /** "tt1234567", if TMDB knows it */
  imdbId: string | null;
  /** A wide still from the film or series (16:9), if TMDB has one */
  backdropPath: string | null;
  /** ISO 639-1 code of the original language ("ko"), if TMDB knows it */
  originalLanguage: string | null;
  /** ISO 3166-1 codes of the production countries (series: where it comes from) */
  countries: string[];
  /** The English title logo (transparent PNG), if TMDB has one */
  logo: { path: string; aspectRatio: number } | null;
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
  backdrop_path?: string | null;
  original_language?: string;
  production_countries?: { iso_3166_1: string }[];
  origin_country?: string[];
  translations?: { translations?: RawTranslation[] };
  overview?: string;
  genres?: { name: string }[];
  runtime?: number | null;
  episode_run_time?: number[];
  seasons?: RawSeason[];
  status?: string;
  next_episode_to_air?: { season_number: number; air_date?: string | null } | null;
  created_by?: { name: string }[];
  imdb_id?: string | null;
  external_ids?: { imdb_id?: string | null };
  videos?: { results?: RawVideo[] };
};

async function tmdb<T>(path: string, params: Record<string, string> = {}, language = LANGUAGE): Promise<T> {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) throw new Error("TMDB_READ_ACCESS_TOKEN is not set");

  const url = new URL(API_URL + path);
  url.searchParams.set("language", language);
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

function toSearchResult(raw: RawTitle, type: TitleType, title = raw.title ?? raw.name ?? ""): SearchResult {
  return {
    tmdbId: raw.id,
    type,
    title,
    originalTitle: raw.original_title ?? raw.original_name ?? "",
    year: yearOf(raw.release_date ?? raw.first_air_date),
    posterPath: raw.poster_path ?? null,
  };
}

/**
 * Films and series matching the query (people are left out). Asked in English,
 * so results show the names the site uses; TMDB still matches Turkish names
 * ("esaretin bedeli" finds The Shawshank Redemption). Turkish productions keep their own name.
 */
export async function searchTitles(query: string): Promise<SearchResult[]> {
  "use cache";
  cacheLife("hours");

  const data = await tmdb<{ results: RawTitle[] }>(
    "/search/multi",
    { query, include_adult: "false" },
    "en-US",
  );

  return data.results
    .filter((r) => r.media_type === "movie" || r.media_type === "tv")
    .slice(0, 10)
    .map((r) => {
      const original = r.original_title ?? r.original_name ?? "";
      const english = r.title ?? r.name ?? "";
      return toSearchResult(r, r.media_type as TitleType, r.original_language === "tr" ? original || english : english);
    });
}

export async function getTitleDetails(type: TitleType, tmdbId: number): Promise<TitleDetails> {
  "use cache";
  // Hours, not days: a new season should show up the same day
  cacheLife("hours");

  // Details plus trailers (Turkish, English or no language), the IMDb id and
  // the names in other languages (for the English one)
  const raw = await tmdb<RawTitle>(`/${type}/${tmdbId}`, {
    append_to_response: "videos,external_ids,translations",
    include_video_language: "tr,en,null",
  });
  // Then the images: English logos, and posters in the title's own language
  const languages = [...new Set(["en", raw.original_language].filter(Boolean))].join(",");
  const images = await tmdb<{ logos?: RawLogo[]; posters?: RawPoster[] }>(`/${type}/${tmdbId}/images`, {
    include_image_language: languages,
  });

  const title = pickDisplayTitle({
    originalLanguage: raw.original_language,
    originalTitle: raw.original_title ?? raw.original_name ?? "",
    localTitle: raw.title ?? raw.name ?? "",
    translations: raw.translations?.translations ?? [],
  });

  const { seasons, upcoming } =
    type === "tv"
      ? splitSeasons(raw.seasons ?? [], todayIn(SITE_TIMEZONE), raw.next_episode_to_air ?? null)
      : { seasons: [], upcoming: null };

  return {
    ...toSearchResult(raw, type, title),
    posterPath: pickPoster(images.posters ?? [], raw.original_language, raw.poster_path ?? null),
    genres: (raw.genres ?? []).map((g) => g.name),
    runtime: type === "movie" ? raw.runtime ?? null : raw.episode_run_time?.[0] ?? null,
    overview: raw.overview ?? "",
    seasons,
    airStatus: type === "tv" ? toAirStatus(raw.status) : null,
    upcomingSeason: upcoming,
    createdBy: (raw.created_by ?? []).map((c) => c.name),
    trailerKey: pickTrailer(raw.videos?.results ?? []),
    imdbId: raw.imdb_id || raw.external_ids?.imdb_id || null,
    backdropPath: raw.backdrop_path ?? null,
    logo: pickLogo(images.logos ?? []),
    originalLanguage: /^[a-z]{2,3}$/.test(raw.original_language ?? "") ? raw.original_language! : null,
    // Films list the countries that made them; series often only say where they come from
    countries: [
      ...new Set(
        [...(raw.production_countries ?? []).map((c) => c.iso_3166_1), ...(type === "tv" ? raw.origin_country ?? [] : [])].filter(
          (c) => /^[A-Z]{2}$/.test(c),
        ),
      ),
    ].slice(0, 20),
  };
}

export type SeasonLength = { episodes: number; minutes: number | null };

/** How many episodes a season has and how long it takes to watch */
export async function getSeasonLength(tmdbId: number, season: number): Promise<SeasonLength> {
  "use cache";
  cacheLife("days");

  const raw = await tmdb<{ episodes?: { runtime?: number | null }[] }>(`/tv/${tmdbId}/season/${season}`);
  const episodes = raw.episodes ?? [];
  return { episodes: episodes.length, minutes: seasonMinutes(episodes.map((e) => e.runtime)) };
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
