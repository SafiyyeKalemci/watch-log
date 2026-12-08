import { describe, expect, it } from "vitest";
import { nextEpisode, type Season } from "../episodes";

const seasons: Season[] = [
  { number: 1, name: "1. Sezon", episodeCount: 3 },
  { number: 2, name: "2. Sezon", episodeCount: 2 },
];

describe("nextEpisode", () => {
  it("starts at the first episode when nothing is watched", () => {
    expect(nextEpisode(seasons, null)).toEqual({ season: 1, episode: 1 });
  });

  it("moves to the next episode in the same season", () => {
    expect(nextEpisode(seasons, { season: 1, episode: 2 })).toEqual({ season: 1, episode: 3 });
  });

  it("moves to the next season after a season finale", () => {
    expect(nextEpisode(seasons, { season: 1, episode: 3 })).toEqual({ season: 2, episode: 1 });
  });

  it("returns null after the series finale", () => {
    expect(nextEpisode(seasons, { season: 2, episode: 2 })).toBeNull();
  });

  it("skips over season numbers that are missing", () => {
    const gappy: Season[] = [
      { number: 1, name: "", episodeCount: 1 },
      { number: 3, name: "", episodeCount: 4 },
    ];
    expect(nextEpisode(gappy, { season: 1, episode: 1 })).toEqual({ season: 3, episode: 1 });
  });

  it("returns null when TMDB has no seasons", () => {
    expect(nextEpisode([], null)).toBeNull();
  });
});
