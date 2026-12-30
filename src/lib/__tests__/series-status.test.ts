import { describe, expect, it } from "vitest";
import { newSeasonOf, splitSeasons, toAirStatus } from "../series-status";

const season = (number: number, airDate: string | null, episodeCount = 8) => ({
  number,
  name: `Sezon ${number}`,
  episodeCount,
  airDate,
});

describe("toAirStatus", () => {
  it("maps TMDB's statuses", () => {
    expect(toAirStatus("Returning Series")).toBe("returning");
    expect(toAirStatus("Planned")).toBe("in_production");
    expect(toAirStatus("Ended")).toBe("ended");
    expect(toAirStatus("Canceled")).toBe("canceled");
    expect(toAirStatus(undefined)).toBeNull();
  });
});

describe("splitSeasons", () => {
  const raw = [
    { season_number: 0, name: "Özel", episode_count: 2, air_date: "2020-01-01" },
    { season_number: 2, name: "Sezon 2", episode_count: 6, air_date: "2024-03-01" },
    { season_number: 1, name: "Sezon 1", episode_count: 6, air_date: "2022-07-15" },
    { season_number: 3, name: "Sezon 3", episode_count: 0, air_date: "2027-03-14" },
  ];

  it("keeps the seasons already out, in order, and the next one coming", () => {
    const { seasons, upcoming } = splitSeasons(raw, "2026-12-30", null);
    expect(seasons.map((s) => s.number)).toEqual([1, 2]);
    expect(upcoming).toEqual({ number: 3, airDate: "2027-03-14" });
  });

  it("counts an undated season with episodes as out, an undated empty one as coming", () => {
    const { seasons, upcoming } = splitSeasons(
      [
        { season_number: 1, name: "S1", episode_count: 10 },
        { season_number: 2, name: "S2", episode_count: 0 },
      ],
      "2026-12-30",
      null,
    );
    expect(seasons.map((s) => s.number)).toEqual([1]);
    expect(upcoming).toEqual({ number: 2, airDate: null });
  });

  it("learns about the next season from the next episode", () => {
    const { upcoming } = splitSeasons(raw.slice(0, 3), "2026-12-30", { season_number: 3, air_date: "2027-03-14" });
    expect(upcoming).toEqual({ number: 3, airDate: "2027-03-14" });
  });
});

describe("newSeasonOf", () => {
  const seasons = [season(1, "2022-07-15"), season(2, "2024-03-01"), season(3, "2026-12-09")];
  const base = { seasons, finished: [1, 2], current: null, dismissed: null, lastActivity: "2024-04-10", today: "2026-12-30" };

  it("finds a season that came out after I last watched", () => {
    expect(newSeasonOf(base)).toEqual({ number: 3, episodeCount: 8, airDate: "2026-12-09" });
  });

  it("works for a series I dropped halfway, pointing at the newest season only", () => {
    const four = [...seasons, season(4, "2026-12-20")];
    expect(newSeasonOf({ ...base, seasons: four, finished: [1], lastActivity: "2026-12-15" })).toMatchObject({ number: 4 });
  });

  it("says nothing once I've seen, started or waved it away", () => {
    expect(newSeasonOf({ ...base, finished: [1, 2, 3] })).toBeNull();
    expect(newSeasonOf({ ...base, current: 3 })).toBeNull();
    expect(newSeasonOf({ ...base, dismissed: 3 })).toBeNull();
  });

  it("ignores seasons that were already out when I last watched", () => {
    expect(newSeasonOf({ ...base, finished: [1], lastActivity: "2026-12-20" })).toBeNull();
  });

  it("without any dates, only counts the last two months", () => {
    expect(newSeasonOf({ ...base, lastActivity: null })).toMatchObject({ number: 3 });
    expect(newSeasonOf({ ...base, lastActivity: null, today: "2027-03-01" })).toBeNull();
  });

  it("ignores seasons that haven't aired", () => {
    expect(newSeasonOf({ ...base, seasons: [season(1, "2022-07-15"), season(2, "2024-03-01"), season(3, "2027-01-05")] })).toBeNull();
  });
});
