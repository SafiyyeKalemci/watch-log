import { describe, expect, it } from "vitest";
import {
  allSeasonsDone,
  groupSeasonEntries,
  planSeriesUpdate,
  seasonMinutes,
  seasonsLabel,
  seasonStates,
  type Season,
  type SeriesInput,
} from "../seasons";

const seasons: Season[] = [1, 2, 3, 4].map((n) => ({ number: n, name: `${n}. Sezon`, episodeCount: 10 }));

describe("seasonStates", () => {
  it("marks finished, current and remaining seasons", () => {
    expect(seasonStates(seasons, [1, 2], 3).map((s) => s.state)).toEqual(["done", "done", "current", "todo"]);
  });

  it("prefers 'done' when the current season is also finished", () => {
    expect(seasonStates(seasons, [1], 1)[0].state).toBe("done");
  });
});

describe("allSeasonsDone", () => {
  it("is true only when every season is finished", () => {
    expect(allSeasonsDone(seasons, [1, 2, 3])).toBe(false);
    expect(allSeasonsDone(seasons, [4, 3, 2, 1])).toBe(true);
    expect(allSeasonsDone([], [])).toBe(false);
  });
});

describe("seasonsLabel", () => {
  it("writes one season, a range, and mixed runs", () => {
    expect(seasonsLabel([3])).toBe("3. sezon");
    expect(seasonsLabel([3, 1, 2])).toBe("1.–3. sezon");
    expect(seasonsLabel([1, 2, 5])).toBe("1.–2. ve 5. sezon");
    expect(seasonsLabel([1, 3, 5])).toBe("1., 3. ve 5. sezon");
    expect(seasonsLabel([])).toBe("");
  });
});

describe("seasonMinutes", () => {
  it("adds up episode runtimes", () => {
    expect(seasonMinutes([60, 55, 65])).toBe(180);
  });

  it("fills unknown runtimes with the average", () => {
    expect(seasonMinutes([60, null, 60, undefined])).toBe(240);
  });

  it("is null when no runtime is known", () => {
    expect(seasonMinutes([null, 0])).toBeNull();
    expect(seasonMinutes([])).toBeNull();
  });
});

describe("groupSeasonEntries", () => {
  const base = { title_id: 1, watched_at: "2026-12-01", mood: "joy", note: null };
  const season = (n: number, over = {}) => ({ ...base, kind: "season" as const, season: n, ...over });
  const film = { ...base, kind: "movie" as const, season: null, title_id: 2 };

  it("merges seasons finished together into one line", () => {
    const [line] = groupSeasonEntries([season(2), season(1), season(3)]);
    expect(line.seasons).toEqual([1, 2, 3]);
    expect(line.members).toHaveLength(3);
  });

  it("keeps different days, moods or series apart, and leaves films alone", () => {
    const lines = groupSeasonEntries([
      season(1),
      film,
      season(2, { watched_at: "2026-12-02" }),
      season(3, { mood: "calm" }),
      season(1, { title_id: 9 }),
      season(4),
    ]);
    expect(lines.map((l) => l.seasons)).toEqual([[1, 4], [], [2], [3], [1]]);
  });
});

describe("planSeriesUpdate", () => {
  const base: SeriesInput = {
    seasons: [1, 2, 3],
    previous: null,
    newlyDone: [],
    current: 1,
    status: "watching",
    finishedAt: "2026-12-10",
    today: "2026-12-10",
  };
  const plan = (over: Partial<SeriesInput>) => planSeriesUpdate({ ...base, ...over });

  it("starts a new series on its first season today", () => {
    expect(plan({})).toEqual({
      show: { status: "watching", current_season: 1, current_season_started_at: "2026-12-10" },
      finished: [],
    });
  });

  it("finishes the season in progress, keeping the day it began, and moves on", () => {
    const result = plan({
      previous: { status: "watching", currentSeason: 1, currentSeasonStartedAt: "2026-11-20", finishedSeasons: [] },
      newlyDone: [1],
      current: 2,
    });
    expect(result).toEqual({
      show: { status: "watching", current_season: 2, current_season_started_at: "2026-12-10" },
      finished: [{ season: 1, started_at: "2026-11-20", watched_at: "2026-12-10" }],
    });
  });

  it("keeps the start day when the current season doesn't change", () => {
    const result = plan({
      previous: { status: "on_hold", currentSeason: 2, currentSeasonStartedAt: "2026-10-01", finishedSeasons: [1] },
      current: 2,
    });
    expect(result).toMatchObject({ show: { current_season: 2, current_season_started_at: "2026-10-01" } });
  });

  it("logs a whole series watched in the past with an unknown date", () => {
    const result = plan({ newlyDone: [3, 1, 2], current: null, status: "completed", finishedAt: null });
    expect(result).toEqual({
      show: { status: "completed", current_season: null, current_season_started_at: null, finished_at: "2026-12-10" },
      finished: [1, 2, 3].map((season) => ({ season, started_at: null, watched_at: null })),
    });
  });

  it("drops the start day if it would come after the finish day", () => {
    const result = plan({
      previous: { status: "watching", currentSeason: 1, currentSeasonStartedAt: "2026-12-05", finishedSeasons: [] },
      newlyDone: [1],
      current: null,
      finishedAt: "2026-11-01",
    });
    expect(result).toMatchObject({ finished: [{ season: 1, started_at: null }] });
  });

  it("clears the season in progress when the series is completed", () => {
    expect(plan({ status: "completed", current: 3, newlyDone: [1, 2] })).toMatchObject({
      show: { current_season: null, finished_at: "2026-12-10" },
    });
  });

  it("rejects seasons that don't exist, are already finished, or are both finished and current", () => {
    expect(plan({ newlyDone: [7] })).toEqual({ error: "Bu sezon numarası diziye uymuyor." });
    expect(plan({ current: 9 })).toEqual({ error: "Bu sezon numarası diziye uymuyor." });
    expect(
      plan({
        previous: { status: "watching", currentSeason: 2, currentSeasonStartedAt: null, finishedSeasons: [1] },
        newlyDone: [1],
      }),
    ).toEqual({ error: "Bu sezonu daha önce bitirmişsin." });
    expect(plan({ newlyDone: [1], current: 1 })).toEqual({ error: "Bitmiş bir sezon aynı anda izleniyor olamaz." });
  });
});
