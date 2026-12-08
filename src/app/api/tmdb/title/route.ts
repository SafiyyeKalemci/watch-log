import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getTitleDetails, nextEpisode, type TitleType } from "@/lib/tmdb";
import { logError } from "@/lib/log";

/**
 * GET /api/tmdb/title?type=tv&id=123 (owner only)
 * Title details plus, for series, the next episode to watch based on the log.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return Response.json({ error: "unauthorized" }, { status: 401 });

  const params = request.nextUrl.searchParams;
  const type = params.get("type");
  const tmdbId = Number(params.get("id"));
  if ((type !== "movie" && type !== "tv") || !Number.isInteger(tmdbId) || tmdbId <= 0) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  let details;
  try {
    details = await getTitleDetails(type as TitleType, tmdbId);
  } catch (error) {
    logError("tmdb-title", error);
    return Response.json({ error: "tmdb_unavailable" }, { status: 502 });
  }

  if (type === "movie") return Response.json({ details, next: null, watchedBefore: false });

  // Furthest episode already logged for this series, if any
  const { data: last } = await supabase
    .from("watch_entries")
    .select("season, episode, titles!inner(tmdb_id, type)")
    .eq("titles.tmdb_id", tmdbId)
    .eq("titles.type", "tv")
    .order("season", { ascending: false })
    .order("episode", { ascending: false })
    .limit(1)
    .maybeSingle();

  return Response.json({
    details,
    next: nextEpisode(details.seasons, last ? { season: last.season, episode: last.episode } : null),
    watchedBefore: Boolean(last),
  });
}
