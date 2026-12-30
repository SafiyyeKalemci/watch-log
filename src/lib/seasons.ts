/**
 * Pure logic for season-based series tracking: which season is where, how a
 * set of seasons is written, and how finished seasons logged together are
 * shown as one line. No database or framework code, so it is unit-tested.
 */

export type Season = {
  number: number;
  name: string;
  episodeCount: number;
  /** When its first episode aired (from TMDB), if known */
  airDate?: string | null;
};

/** Where I am on a series, as the entry form needs it */
export type SeriesProgress = {
  status: string;
  rating: number | null;
  currentSeason: number | null;
  currentSeasonStartedAt: string | null;
  finishedSeasons: number[];
};

export type SeasonState = "done" | "current" | "todo";

/** Each season with where I am on it */
export function seasonStates(
  seasons: Season[],
  finished: number[],
  current: number | null,
): (Season & { state: SeasonState })[] {
  const done = new Set(finished);
  return seasons.map((s) => ({
    ...s,
    state: done.has(s.number) ? "done" : s.number === current ? "current" : "todo",
  }));
}

/** True when every season TMDB knows about is finished */
export function allSeasonsDone(seasons: Season[], finished: number[]): boolean {
  const done = new Set(finished);
  return seasons.length > 0 && seasons.every((s) => done.has(s.number));
}

/**
 * "3. sezon", "1.–3. sezon", "1.–2. ve 5. sezon".
 * Runs of consecutive seasons are written as a range.
 */
export function seasonsLabel(numbers: number[]): string {
  const sorted = [...new Set(numbers)].sort((a, b) => a - b);
  if (sorted.length === 0) return "";

  const runs: [number, number][] = [];
  for (const n of sorted) {
    const last = runs.at(-1);
    if (last && n === last[1] + 1) last[1] = n;
    else runs.push([n, n]);
  }
  const parts = runs.map(([a, b]) => (a === b ? `${a}.` : `${a}.–${b}.`));
  const joined = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} ve ${parts.at(-1)}`;
  return `${joined} sezon`;
}

/**
 * Minutes a season takes, from its episodes' runtimes. Episodes with no
 * runtime count as the average of the known ones; null when none is known.
 */
export function seasonMinutes(runtimes: (number | null | undefined)[]): number | null {
  const known = runtimes.filter((r): r is number => typeof r === "number" && r > 0);
  if (known.length === 0) return null;
  const average = known.reduce((sum, r) => sum + r, 0) / known.length;
  return Math.round(average * runtimes.length);
}

type Groupable = {
  kind: "movie" | "season";
  season: number | null;
  title_id: number;
  watched_at: string | null;
  mood: string | null;
  note: string | null;
  long_note?: string | null;
};

export type Grouped<T> = T & {
  /** Season numbers in this line (empty for films) */
  seasons: number[];
  /** The entries behind this line */
  members: T[];
};

/**
 * Seasons of one series finished on the same day with the same mood and note
 * (usually logged in one go) become one line: "1.–8. sezon". Films and every
 * other entry stay as they are. The order of first appearance is kept.
 */
export function groupSeasonEntries<T extends Groupable>(entries: T[]): Grouped<T>[] {
  const out: Grouped<T>[] = [];
  const byKey = new Map<string, Grouped<T>>();

  for (const e of entries) {
    if (e.kind !== "season" || e.season === null) {
      out.push({ ...e, seasons: [], members: [e] });
      continue;
    }
    const key = [e.title_id, e.watched_at, e.mood, e.note, e.long_note ?? ""].join("|");
    const group = byKey.get(key);
    if (group) {
      group.members.push(e);
      group.seasons = [...group.seasons, e.season].sort((a, b) => a - b);
    } else {
      const created: Grouped<T> = { ...e, seasons: [e.season], members: [e] };
      byKey.set(key, created);
      out.push(created);
    }
  }
  return out;
}

// --- Saving the series form ------------------------------------------------

export type SeriesInput = {
  /** Season numbers TMDB knows */
  seasons: number[];
  /** What the database says now (null: first time this series is logged) */
  previous: {
    status: string;
    currentSeason: number | null;
    currentSeasonStartedAt: string | null;
    finishedSeasons: number[];
  } | null;
  /** Seasons marked finished in this form */
  newlyDone: number[];
  /** The season marked "izliyorum", if any */
  current: number | null;
  status: "watching" | "completed" | "on_hold" | "dropped";
  /** When the newly finished seasons ended (null: unknown) */
  finishedAt: string | null;
  /** In my own time zone */
  today: string;
};

export type SeriesPlan =
  | { error: string }
  | {
      show: {
        status: SeriesInput["status"];
        current_season: number | null;
        current_season_started_at: string | null;
        /** Set when the series has just been completed, cleared when it is reopened */
        finished_at?: string | null;
      };
      finished: { season: number; started_at: string | null; watched_at: string | null }[];
    };

/**
 * Checks the series form against TMDB and the database, and works out what
 * to write: the show's new state and one entry per newly finished season.
 */
export function planSeriesUpdate(input: SeriesInput): SeriesPlan {
  const known = new Set(input.seasons);
  const before = new Set(input.previous?.finishedSeasons ?? []);
  const newlyDone = [...new Set(input.newlyDone)].sort((a, b) => a - b);

  if (newlyDone.some((n) => !known.has(n))) return { error: "Bu sezon numarası diziye uymuyor." };
  if (newlyDone.some((n) => before.has(n))) return { error: "Bu sezonu daha önce bitirmişsin." };

  // A completed series has no season in progress
  const current = input.status === "completed" ? null : input.current;
  if (current !== null) {
    if (!known.has(current)) return { error: "Bu sezon numarası diziye uymuyor." };
    if (before.has(current) || newlyDone.includes(current)) {
      return { error: "Bitmiş bir sezon aynı anda izleniyor olamaz." };
    }
  }

  const prev = input.previous;
  const startedAt = current === null ? null : current === prev?.currentSeason ? prev.currentSeasonStartedAt : input.today;

  const show: Extract<SeriesPlan, { show: unknown }>["show"] = {
    status: input.status,
    current_season: current,
    current_season_started_at: startedAt,
  };
  if (input.status === "completed" && prev?.status !== "completed") {
    show.finished_at = newlyDone.length > 0 && input.finishedAt ? input.finishedAt : input.today;
  } else if (input.status !== "completed" && prev?.status === "completed") {
    show.finished_at = null;
  }

  const finished = newlyDone.map((season) => {
    // The day I began it is known only if it was the season in progress
    let began = season === prev?.currentSeason ? prev.currentSeasonStartedAt : null;
    if (began && input.finishedAt && began > input.finishedAt) began = null;
    return { season, started_at: began, watched_at: input.finishedAt };
  });

  return { show, finished };
}
