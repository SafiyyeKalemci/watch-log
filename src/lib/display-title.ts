/**
 * Which name a title goes by on the site, and which logo it gets.
 * Pure helpers, so they can be tested without TMDB.
 */

export type RawTranslation = { iso_639_1: string; data?: { title?: string; name?: string } };
export type RawLogo = { file_path: string; aspect_ratio: number; iso_639_1: string | null; vote_average?: number };
export type RawPoster = { file_path: string; iso_639_1: string | null; vote_average?: number };

/**
 * Turkish productions keep their own (Turkish) name; everything else goes by
 * its English name, since TMDB's Turkish names are often loose fan translations.
 * Without an English name: the original if it's English, else the Turkish one.
 */
export function pickDisplayTitle(opts: {
  originalLanguage?: string;
  originalTitle: string;
  localTitle: string;
  translations: RawTranslation[];
}): string {
  const { originalLanguage, originalTitle, localTitle, translations } = opts;
  if (originalLanguage === "tr") return originalTitle || localTitle;

  const en = translations.find((t) => t.iso_639_1 === "en");
  const english = (en?.data?.title ?? en?.data?.name ?? "").trim();
  if (english) return english;
  if (originalLanguage === "en" && originalTitle) return originalTitle;
  return localTitle || originalTitle;
}

/** The best-voted English logo, if there is one */
export function pickLogo(logos: RawLogo[]): { path: string; aspectRatio: number } | null {
  const best = logos
    .filter((l) => l.iso_639_1 === "en" && l.file_path && l.aspect_ratio > 0)
    .sort((a, b) => (b.vote_average ?? 0) - (a.vote_average ?? 0))[0];
  return best ? { path: best.file_path, aspectRatio: best.aspect_ratio } : null;
}

/**
 * The poster in the title's own language (a Korean poster for a Korean series),
 * best-voted first; without one, TMDB's default poster.
 */
export function pickPoster(posters: RawPoster[], originalLanguage: string | undefined, fallback: string | null): string | null {
  const best = posters
    .filter((p) => p.file_path && originalLanguage && p.iso_639_1 === originalLanguage)
    .sort((a, b) => (b.vote_average ?? 0) - (a.vote_average ?? 0))[0];
  return best?.file_path ?? fallback;
}
