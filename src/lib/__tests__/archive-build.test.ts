import { describe, expect, it } from "vitest";
import {
  applyFilters,
  archiveYears,
  buildArchive,
  hrefWith,
  isFiltered,
  readFilters,
  type ArchiveRow,
} from "../archive-build";

const film = { id: 1, type: "movie" as const, title: "Her Şey Ortada", year: 2026, poster_path: null };
const series = { id: 2, type: "tv" as const, title: "Reply 1988", year: 2015, poster_path: null };
const other = { id: 3, type: "movie" as const, title: "Çiçek", year: 2020, poster_path: null };

const rows: ArchiveRow[] = [
  { title_id: 3, watched_at: null, rating: 6, mood: "calm", created_at: "2026-01-02T10:00:00Z", titles: other },
  { title_id: 1, watched_at: "2025-11-25", rating: 6, mood: "uncanny", created_at: "2025-11-25T21:00:00Z", titles: film },
  { title_id: 2, watched_at: "2026-11-29", rating: null, mood: "joy", created_at: "2026-11-29T21:00:00Z", titles: series },
  { title_id: 2, watched_at: "2026-11-30", rating: null, mood: "melancholy", created_at: "2026-11-30T21:00:00Z", titles: series },
  { title_id: 2, watched_at: "2026-12-07", rating: null, mood: "melancholy", created_at: "2026-12-07T21:00:00Z", titles: series },
  { title_id: 1, watched_at: "2026-12-01", rating: 8, mood: "uncanny", created_at: "2026-12-01T21:00:00Z", titles: film },
];

const started = { id: 4, type: "tv" as const, title: "Mushishi", year: 2005, poster_path: null };

const items = buildArchive(rows, [
  { title_id: 2, status: "watching", rating: 9, current_season: 2, started_at: "2026-11-01", titles: series },
  { title_id: 4, status: "on_hold", rating: null, current_season: 1, started_at: "2026-10-05", titles: started },
]);
const byId = (id: number) => items.find((i) => i.id === id)!;

describe("buildArchive", () => {
  it("makes one item per title", () => {
    expect(items).toHaveLength(4);
    expect(byId(2).entryCount).toBe(3);
  });

  it("includes a series I started but haven't finished a season of, with its status", () => {
    expect(byId(4)).toMatchObject({ entryCount: 0, status: "on_hold", currentSeason: 1, lastActivity: "2026-10-05" });
    expect(byId(2)).toMatchObject({ status: "watching", currentSeason: 2 });
    expect(byId(1).status).toBeNull();
  });

  it("uses the latest rating for films and the overall rating for series", () => {
    expect(byId(1).rating).toBe(8);
    expect(byId(2).rating).toBe(9);
  });

  it("ranks moods by how often they appear", () => {
    expect(byId(2).topMood).toBe("melancholy");
    expect(byId(2).moods).toEqual(["melancholy", "joy"]);
  });

  it("collects the years I watched each title in", () => {
    expect(byId(1).watchedYears.sort()).toEqual([2025, 2026]);
    expect(byId(3).watchedYears).toEqual([]);
    expect(archiveYears(items)).toEqual([2026, 2025]);
  });

  it("falls back to the log date for undated entries", () => {
    expect(byId(3).lastActivity).toBe("2026-01-02");
  });
});

describe("filters", () => {
  it("reads valid filters and ignores invalid ones", () => {
    expect(readFilters({ type: "tv", mood: "joy", year: "2026", sort: "title" })).toEqual({
      type: "tv",
      mood: "joy",
      year: 2026,
      sort: "title",
    });
    expect(readFilters({ type: "book", mood: "angry", year: "abc", sort: "random" })).toEqual({
      type: "all",
      mood: null,
      year: null,
      sort: "recent",
    });
  });

  it("builds short URLs that leave out defaults", () => {
    const none = readFilters({});
    expect(hrefWith(none, {})).toBe("/archive");
    expect(hrefWith(none, { type: "movie", mood: "uncanny" })).toBe("/archive?type=movie&mood=uncanny");
    expect(isFiltered(none)).toBe(false);
    expect(isFiltered({ ...none, year: 2026 })).toBe(true);
  });

  it("filters by type, mood (any appearance) and year", () => {
    const base = readFilters({});
    expect(applyFilters(items, { ...base, type: "movie" }).map((i) => i.id).sort()).toEqual([1, 3]);
    expect(applyFilters(items, { ...base, mood: "joy" }).map((i) => i.id)).toEqual([2]);
    expect(applyFilters(items, { ...base, year: 2025 }).map((i) => i.id)).toEqual([1]);
  });

  it("sorts by recent, rating and Turkish title order", () => {
    const base = readFilters({});
    expect(applyFilters(items, base).map((i) => i.id)).toEqual([2, 1, 4, 3]);
    expect(applyFilters(items, { ...base, sort: "rating" }).map((i) => i.id)).toEqual([2, 1, 3, 4]);
    // Turkish alphabet: Ç comes after C and before D, so "Çiçek" sorts before "Her Şey Ortada"
    expect(applyFilters(items, { ...base, sort: "title" }).map((i) => i.title)).toEqual([
      "Çiçek",
      "Her Şey Ortada",
      "Mushishi",
      "Reply 1988",
    ]);
  });
});
