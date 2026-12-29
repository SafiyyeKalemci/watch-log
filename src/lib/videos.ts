/**
 * Picking the trailer to show from TMDB's list of videos. Pure, so it is
 * unit-tested.
 */

export type RawVideo = {
  key: string;
  site: string;
  type: string;
  official?: boolean;
  iso_639_1?: string | null;
  published_at?: string;
};

const TYPE_RANK: Record<string, number> = { Trailer: 0, Teaser: 1 };
const LANGUAGE_RANK: Record<string, number> = { tr: 0, en: 1 };

/**
 * The YouTube key of the best trailer: a trailer before a teaser, Turkish
 * before English before anything else, official before fan-made, then the
 * newest. Null when there is none.
 */
export function pickTrailer(videos: RawVideo[]): string | null {
  const candidates = videos.filter((v) => v.site === "YouTube" && v.key && v.type in TYPE_RANK);
  candidates.sort(
    (a, b) =>
      TYPE_RANK[a.type] - TYPE_RANK[b.type] ||
      (LANGUAGE_RANK[a.iso_639_1 ?? ""] ?? 2) - (LANGUAGE_RANK[b.iso_639_1 ?? ""] ?? 2) ||
      Number(b.official ?? false) - Number(a.official ?? false) ||
      (b.published_at ?? "").localeCompare(a.published_at ?? ""),
  );
  return candidates[0]?.key ?? null;
}

export const youtubeUrl = (key: string) => `https://www.youtube.com/watch?v=${encodeURIComponent(key)}`;
export const imdbUrl = (id: string) => `https://www.imdb.com/title/${encodeURIComponent(id)}/`;
