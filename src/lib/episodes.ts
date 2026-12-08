export type Season = { number: number; name: string; episodeCount: number };

/** The episode after the furthest one watched (null when the series is done). */
export function nextEpisode(
  seasons: Season[],
  last: { season: number; episode: number } | null,
): { season: number; episode: number } | null {
  if (seasons.length === 0) return null;
  if (!last) return { season: seasons[0].number, episode: 1 };

  const current = seasons.find((s) => s.number === last.season);
  if (current && last.episode < current.episodeCount) {
    return { season: last.season, episode: last.episode + 1 };
  }
  const following = seasons.find((s) => s.number > last.season);
  return following ? { season: following.number, episode: 1 } : null;
}
