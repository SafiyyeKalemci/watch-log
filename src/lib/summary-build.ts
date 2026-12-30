/**
 * Pure logic behind the summaries: a monthly page and a yearly wrap-up built
 * from dated entries. No database or framework code, so it is unit-tested.
 */
import { addDays, monthLong, monthShort, weekdayIndex } from "./dates";
import { countMoods, heatDay, totals, type HeatDay, type JournalEntry, type MoodCount, type Totals } from "./journal-build";
import type { MoodKey } from "./moods";
import { countPlaces, type Places } from "./places";
import { groupSeasonEntries, seasonsLabel } from "./seasons";

export type SummaryEntry = JournalEntry & {
  titles: JournalEntry["titles"] & {
    type: "movie" | "tv";
    genres: string[] | null;
    original_language?: string | null;
    countries?: string[] | null;
  };
};

// --- Months as "YYYY-MM" --------------------------------------------------

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const YEAR_RE = /^\d{4}$/;

/** "2026-12" or "2026" from a URL segment; anything else is null */
export function readPeriod(value: string): { kind: "month"; month: string } | { kind: "year"; year: number } | null {
  if (MONTH_RE.test(value)) return { kind: "month", month: value };
  if (YEAR_RE.test(value) && Number(value) >= 1900) return { kind: "year", year: Number(value) };
  return null;
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

export function monthDays(month: string): string[] {
  const days: string[] = [];
  for (let d = `${month}-01`; d.startsWith(month); d = addDays(d, 1)) days.push(d);
  return days;
}

/** The half year a month sits in: January–June or July–December */
export function halfYear(month: string): string[] {
  const start = Number(month.slice(5)) <= 6 ? 1 : 7;
  return Array.from({ length: 6 }, (_, i) => `${month.slice(0, 4)}-${String(start + i).padStart(2, "0")}`);
}

/** "Aralık 2026" */
export function monthTitle(month: string): string {
  const name = monthLong(`${month}-01`);
  return `${name.charAt(0).toLocaleUpperCase("tr-TR")}${name.slice(1)} ${month.slice(0, 4)}`;
}

// --- Shared ---------------------------------------------------------------

export type SummaryTotals = Totals & { days: number };

export type FinishedItem = {
  key: string;
  titleId: number;
  title: string;
  posterPath: string | null;
  /** "film", "sinemada" or "1.–2. sezon" */
  label: string;
  mood: MoodKey | null;
};

export type NoteItem = { id: number; titleId: number; title: string; text: string; mood: MoodKey | null; date: string };

function summaryTotals(entries: SummaryEntry[]): SummaryTotals {
  return { ...totals(entries), days: new Set(entries.map((e) => e.watched_at)).size };
}

/** The key with the highest count; ties go to the first one seen */
function topKey(counts: Map<string, number>): string | null {
  let best: string | null = null;
  for (const [key, count] of counts) if (best === null || count > counts.get(best)!) best = key;
  return best;
}

// --- Monthly page ---------------------------------------------------------

export type MonthSummary = {
  month: string;
  title: string;
  /** This month isn't over yet */
  soFar: boolean;
  totals: SummaryTotals;
  moods: MoodCount[];
  /** One square per day of the month */
  days: HeatDay[];
  /** Empty squares before the 1st (0 = the month starts on a Monday) */
  offset: number;
  /** The day the calendar opens on: the latest day with an entry */
  initialDay: string | null;
  /** Films and seasons finished this month, newest first */
  finished: FinishedItem[];
  /** The month's latest note */
  note: NoteItem | null;
  /** Languages and countries of the month's titles */
  places: Places;
  prev: string | null;
  next: string | null;
};

/**
 * @param entries  the month's dated entries, oldest first
 * @param earliest the first dated entry ever, so the arrows stop there
 */
export function buildMonth(entries: SummaryEntry[], month: string, today: string, earliest: string | null): MonthSummary {
  const mine = entries.filter((e) => e.watched_at.startsWith(month));
  const byDay = new Map<string, SummaryEntry[]>();
  for (const e of mine) byDay.set(e.watched_at, [...(byDay.get(e.watched_at) ?? []), e]);

  const days = monthDays(month).map((d) => heatDay(d, byDay.get(d) ?? [], today));
  const thisMonth = today.slice(0, 7);
  const newestFirst = [...mine].reverse();
  const withNote = newestFirst.find((e) => e.note);

  return {
    month,
    title: monthTitle(month),
    soFar: month === thisMonth,
    totals: summaryTotals(mine),
    moods: countMoods(mine),
    days,
    offset: weekdayIndex(`${month}-01`),
    initialDay: mine.at(-1)?.watched_at ?? null,
    finished: groupSeasonEntries(newestFirst).map((e) => ({
      key: `${e.id}`,
      titleId: e.title_id,
      title: e.titles.title,
      posterPath: e.titles.poster_path,
      label: e.kind === "season" ? seasonsLabel(e.seasons) : e.at_cinema ? "sinemada" : "film",
      mood: e.mood,
    })),
    note: withNote
      ? {
          id: withNote.id,
          titleId: withNote.title_id,
          title: withNote.titles.title,
          text: withNote.note!,
          mood: withNote.mood,
          date: withNote.watched_at,
        }
      : null,
    places: countPlaces(mine),
    prev: earliest && earliest.slice(0, 7) < month ? addMonths(month, -1) : null,
    next: month < thisMonth ? addMonths(month, 1) : null,
  };
}

// --- Yearly wrap-up -------------------------------------------------------

export type SummaryShow = {
  title_id: number;
  status: string;
  rating: number | null;
  finished_at: string | null;
  titles: { title: string; poster_path: string | null };
};

export type RatedItem = {
  titleId: number;
  title: string;
  posterPath: string | null;
  type: "movie" | "tv";
  rating: number;
};

export type YearSummary = {
  year: number;
  /** The year isn't over yet: "şu ana kadar" */
  soFar: boolean;
  totals: SummaryTotals;
  topMood: MoodCount | null;
  /** January to December; mood is the month's most common one */
  months: { month: string; short: string; mood: MoodKey | null; count: number }[];
  /** Highest rated films and series of the year, at most five */
  topRated: RatedItem[];
  /** Series completed this year */
  finishedSeries: { titleId: number; title: string; posterPath: string | null }[];
  busiestMonth: string | null;
  topGenre: string | null;
  first: { date: string; title: string } | null;
  /** Languages and countries of the year's titles */
  places: Places;
  /** Cinema visits, oldest first */
  tickets: { id: number; titleId: number; title: string; mood: MoodKey | null; date: string }[];
  prev: number | null;
  next: number | null;
  /** Every year from the first entry to this one, for the year bar */
  years: number[];
};

/**
 * @param entries the year's dated entries, oldest first
 * @param shows   every tracked series (for overall ratings and completion)
 */
export function buildYear(
  entries: SummaryEntry[],
  year: number,
  today: string,
  earliest: string | null,
  shows: SummaryShow[],
): YearSummary {
  const prefix = String(year);
  const mine = entries.filter((e) => e.watched_at.startsWith(prefix));
  const thisYear = Number(today.slice(0, 4));

  const months = Array.from({ length: 12 }, (_, i) => {
    const month = `${prefix}-${String(i + 1).padStart(2, "0")}`;
    const inMonth = mine.filter((e) => e.watched_at.startsWith(month));
    return { month, short: monthShort(`${month}-01`), mood: countMoods(inMonth)[0]?.key ?? null, count: inMonth.length };
  });
  const busiest = months.reduce<(typeof months)[number] | null>(
    (best, m) => (m.count > 0 && (!best || m.count > best.count) ? m : best),
    null,
  );

  // Ratings: a film's latest rating this year; a series' overall rating if I finished a season of it this year
  const rated = new Map<number, RatedItem>();
  for (const e of mine) {
    if (e.kind === "movie" && e.rating) {
      rated.set(e.title_id, {
        titleId: e.title_id,
        title: e.titles.title,
        posterPath: e.titles.poster_path,
        type: "movie",
        rating: e.rating,
      });
    }
  }
  const seriesThisYear = new Set(mine.filter((e) => e.kind === "season").map((e) => e.title_id));
  for (const s of shows) {
    if (s.rating && seriesThisYear.has(s.title_id)) {
      rated.set(s.title_id, {
        titleId: s.title_id,
        title: s.titles.title,
        posterPath: s.titles.poster_path,
        type: "tv",
        rating: s.rating,
      });
    }
  }

  const genres = new Map<string, number>();
  for (const e of mine) for (const g of e.titles.genres ?? []) genres.set(g, (genres.get(g) ?? 0) + 1);

  return {
    year,
    soFar: year === thisYear,
    totals: summaryTotals(mine),
    topMood: countMoods(mine)[0] ?? null,
    months,
    topRated: [...rated.values()].sort((a, b) => b.rating - a.rating).slice(0, 5),
    finishedSeries: shows
      .filter((s) => s.status === "completed" && s.finished_at?.startsWith(prefix))
      .sort((a, b) => (a.finished_at ?? "").localeCompare(b.finished_at ?? ""))
      .map((s) => ({ titleId: s.title_id, title: s.titles.title, posterPath: s.titles.poster_path })),
    busiestMonth: busiest ? monthLong(`${busiest.month}-01`) : null,
    topGenre: topKey(genres),
    first: mine[0] ? { date: mine[0].watched_at, title: mine[0].titles.title } : null,
    tickets: mine
      .filter((e) => e.at_cinema)
      .map((e) => ({ id: e.id, titleId: e.title_id, title: e.titles.title, mood: e.mood, date: e.watched_at })),
    places: countPlaces(mine),
    prev: earliest && Number(earliest.slice(0, 4)) < year ? year - 1 : null,
    next: year < thisYear ? year + 1 : null,
    years: Array.from(
      { length: thisYear - Math.min(year, earliest ? Number(earliest.slice(0, 4)) : thisYear) + 1 },
      (_, i) => Math.min(year, earliest ? Number(earliest.slice(0, 4)) : thisYear) + i,
    ),
  };
}
