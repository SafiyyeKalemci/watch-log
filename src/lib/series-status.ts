/**
 * A series' life on TMDB (still airing? new season out?) next to my own progress.
 * Pure helpers, so they can be tested without TMDB or a database.
 */
import { addDays } from "./dates";
import type { Season } from "./seasons";

export type AirStatus = "returning" | "in_production" | "ended" | "canceled";

export const AIR_STATUS_LABELS: Record<AirStatus, string> = {
  returning: "devam ediyor",
  in_production: "yapımda",
  ended: "bitti",
  canceled: "iptal edildi",
};

/** TMDB's status text ("Returning Series", "Ended", ...) as ours */
export function toAirStatus(status: string | undefined): AirStatus | null {
  switch (status) {
    case "Returning Series":
      return "returning";
    case "In Production":
    case "Planned":
    case "Pilot":
      return "in_production";
    case "Ended":
      return "ended";
    case "Canceled":
      return "canceled";
    default:
      return null;
  }
}

export type RawSeason = { season_number: number; name: string; episode_count: number; air_date?: string | null };
export type UpcomingSeason = { number: number; airDate: string | null };

/**
 * Splits TMDB's seasons into the ones already out and the next one coming.
 * Specials (season 0) are left out. A season counts as out once its first episode
 * has aired (or, with no date, once TMDB lists episodes for it).
 */
export function splitSeasons(
  raw: RawSeason[],
  today: string,
  nextEpisode: { season_number: number; air_date?: string | null } | null,
): { seasons: Season[]; upcoming: UpcomingSeason | null } {
  const seasons: Season[] = [];
  let upcoming: UpcomingSeason | null = null;
  for (const s of [...raw].sort((a, b) => a.season_number - b.season_number)) {
    if (s.season_number < 1) continue;
    const airDate = s.air_date || null;
    const out = airDate ? airDate <= today : s.episode_count > 0;
    if (out) {
      seasons.push({ number: s.season_number, name: s.name, episodeCount: s.episode_count, airDate });
    } else if (!upcoming) {
      upcoming = { number: s.season_number, airDate };
    }
  }
  // TMDB sometimes knows the next episode before it lists its season
  const last = seasons.at(-1)?.number ?? 0;
  if (!upcoming && nextEpisode && nextEpisode.season_number > last) {
    upcoming = { number: nextEpisode.season_number, airDate: nextEpisode.air_date || null };
  }
  return { seasons, upcoming };
}

export type NewSeason = { number: number; episodeCount: number; airDate: string };

/**
 * The season that came out since I last watched the series, if any: past every
 * season I've finished, am on or have waved away ("Sonra"), and aired after my last
 * activity on it (or within the last two months, if I have no dates for it).
 * With several, the first one, since that's the one to watch next.
 */
export function newSeasonOf(opts: {
  seasons: Season[];
  finished: number[];
  current: number | null;
  dismissed: number | null;
  lastActivity: string | null;
  today: string;
}): NewSeason | null {
  const { seasons, finished, current, dismissed, lastActivity, today } = opts;
  const seen = Math.max(0, ...finished, current ?? 0, dismissed ?? 0);
  const since = lastActivity ?? addDays(today, -60);
  const found = seasons.find((s) => s.number > seen && s.airDate && s.airDate <= today && s.airDate > since);
  return found?.airDate ? { number: found.number, episodeCount: found.episodeCount, airDate: found.airDate } : null;
}
