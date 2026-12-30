import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { MoodKey } from "@/lib/moods";
import { getCredits, getTitleDetails, type Credits, type TitleDetails, type TitleType } from "@/lib/tmdb";
import { SITE_TIMEZONE } from "@/lib/config";
import { todayIn } from "@/lib/dates";
import { newSeasonOf, type NewSeason } from "@/lib/series-status";
import { JOURNAL_TAG } from "./journal";
import { logError } from "@/lib/log";

export type TitleEntry = {
  id: number;
  kind: "movie" | "season";
  season: number | null;
  started_at: string | null;
  watched_at: string | null;
  rating: number | null;
  mood: MoodKey | null;
  note: string | null;
  long_note: string | null;
  at_cinema: boolean;
  cinema_name: string | null;
  is_rewatch: boolean;
  created_at: string;
};

export type TitlePageData = {
  id: number;
  type: TitleType;
  tmdbId: number;
  title: string;
  originalTitle: string | null;
  year: number | null;
  posterPath: string | null;
  genres: string[];
  runtime: number | null;
  /** From TMDB; null when TMDB is unreachable (the page still shows my log) */
  details: TitleDetails | null;
  credits: Credits | null;
  /** Newest first; undated entries last */
  entries: TitleEntry[];
  show: {
    status: string;
    rating: number | null;
    started_at: string | null;
    finished_at: string | null;
    current_season: number | null;
    current_season_started_at: string | null;
    dismissed_season: number | null;
  } | null;
  /** A season that came out since I last watched the series (series only) */
  newSeason: NewSeason | null;
};

/** One title and my whole history with it, read as a visitor and cached */
export async function getTitlePage(id: number): Promise<TitlePageData | null> {
  "use cache";
  cacheTag(JOURNAL_TAG);
  cacheLife("hours");

  const supabase = createPublicClient();
  const { data: title, error } = await supabase
    .from("titles")
    .select("id, type, tmdb_id, title, original_title, year, poster_path, genres, runtime")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!title) return null;

  const [entriesResult, showResult] = await Promise.all([
    supabase
      .from("watch_entries")
      .select("id, kind, season, started_at, watched_at, rating, mood, note, long_note, at_cinema, cinema_name, is_rewatch, created_at")
      .eq("title_id", id)
      .order("watched_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false }),
    title.type === "tv"
      ? supabase
          .from("shows")
          .select("status, rating, started_at, finished_at, current_season, current_season_started_at, dismissed_season")
          .eq("title_id", id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (entriesResult.error) throw entriesResult.error;

  const type = title.type as TitleType;
  let details: TitleDetails | null = null;
  let credits: Credits | null = null;
  try {
    [details, credits] = await Promise.all([getTitleDetails(type, title.tmdb_id), getCredits(type, title.tmdb_id)]);
  } catch (err) {
    logError("title-page", err);
  }

  const entries = (entriesResult.data ?? []) as TitleEntry[];
  const show = (showResult.data ?? null) as TitlePageData["show"];
  let newSeason: NewSeason | null = null;
  if (show && details) {
    const seasonEntries = entries.filter((e) => e.kind === "season" && e.season);
    const lastActivity =
      [
        ...seasonEntries.map((e) => e.watched_at ?? e.created_at.slice(0, 10)),
        show.current_season_started_at,
        show.started_at,
      ]
        .filter((d): d is string => Boolean(d))
        .sort()
        .at(-1) ?? null;
    newSeason = newSeasonOf({
      seasons: details.seasons,
      finished: seasonEntries.map((e) => e.season as number),
      current: show.status === "completed" ? null : show.current_season,
      dismissed: show.dismissed_season,
      lastActivity,
      today: todayIn(SITE_TIMEZONE),
    });
  }

  return {
    id: title.id,
    type,
    tmdbId: title.tmdb_id,
    title: title.title,
    originalTitle: title.original_title,
    year: title.year,
    posterPath: title.poster_path,
    genres: title.genres ?? [],
    runtime: title.runtime,
    details,
    credits,
    entries,
    show,
    newSeason,
  };
}
