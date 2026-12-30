/**
 * Where the titles I watched come from: languages and countries, counted once
 * per title, with Turkish names. Pure, so it is unit-tested.
 */

export type PlaceCount = { code: string; name: string; count: number };
export type PlaceTitle = { id: number; title: string; posterPath: string | null };
/** A country, with the titles I watched from it (in the order I first watched them) */
export type CountryPlace = PlaceCount & { titles: PlaceTitle[] };
export type Places = { languages: PlaceCount[]; countries: CountryPlace[] };

type Placed = {
  title_id: number;
  titles: { title?: string; poster_path?: string | null; original_language?: string | null; countries?: string[] | null };
};

// TMDB's own codes and names that read badly in Turkish
const LANGUAGE_CODES: Record<string, string> = { cn: "yue", nb: "no" };
const COUNTRY_NAMES: Record<string, string> = { US: "ABD", HK: "Hong Kong", MO: "Makao" };

const languageNames = new Intl.DisplayNames("tr", { type: "language" });
const regionNames = new Intl.DisplayNames("tr", { type: "region" });

/** "ko" → "Korece"; null for TMDB's "no language" (xx) and unknown codes */
export function languageName(code: string): string | null {
  const iso = LANGUAGE_CODES[code] ?? code;
  try {
    const name = languageNames.of(iso);
    return name && name !== iso ? name.charAt(0).toLocaleUpperCase("tr-TR") + name.slice(1) : null;
  } catch {
    return null;
  }
}

/** "KR" → "Güney Kore"; null for unknown codes */
export function countryName(code: string): string | null {
  if (COUNTRY_NAMES[code]) return COUNTRY_NAMES[code];
  try {
    const name = regionNames.of(code);
    return name && name !== code ? name : null;
  } catch {
    return null;
  }
}

function ranked(counts: Map<string, number>, name: (code: string) => string | null): PlaceCount[] {
  return [...counts]
    .map(([code, count]) => ({ code, count, name: name(code) }))
    .filter((p): p is PlaceCount => p.name !== null)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "tr"));
}

/** Each title counts once, however many times (or seasons) I watched it */
export function countPlaces(entries: Placed[]): Places {
  const seen = new Set<number>();
  const languages = new Map<string, number>();
  const countries = new Map<string, number>();
  const titles = new Map<string, PlaceTitle[]>();
  for (const e of entries) {
    if (seen.has(e.title_id)) continue;
    seen.add(e.title_id);
    const lang = e.titles.original_language;
    if (lang) languages.set(lang, (languages.get(lang) ?? 0) + 1);
    for (const c of new Set(e.titles.countries ?? [])) {
      countries.set(c, (countries.get(c) ?? 0) + 1);
      titles.set(c, [
        ...(titles.get(c) ?? []),
        { id: e.title_id, title: e.titles.title ?? "", posterPath: e.titles.poster_path ?? null },
      ]);
    }
  }
  return {
    languages: ranked(languages, languageName),
    countries: ranked(countries, countryName).map((c) => ({ ...c, titles: titles.get(c.code) ?? [] })),
  };
}
