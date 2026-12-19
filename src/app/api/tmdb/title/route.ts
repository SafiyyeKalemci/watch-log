import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { SeriesProgress } from "@/lib/seasons";
import { getTitleDetails, type TitleDetails, type TitleType } from "@/lib/tmdb";
import { logError } from "@/lib/log";

type TitleResponse = { details: TitleDetails; progress: SeriesProgress | null };

/**
 * GET /api/tmdb/title?type=tv&id=123 (owner only)
 * Title details plus, for series, the seasons already finished and the one in progress.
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

  if (type === "movie") return Response.json({ details, progress: null } satisfies TitleResponse);

  // The series as I've logged it so far, if at all
  const { data: show } = await supabase
    .from("shows")
    .select("title_id, status, rating, current_season, current_season_started_at, titles!inner(tmdb_id, type)")
    .eq("titles.tmdb_id", tmdbId)
    .eq("titles.type", "tv")
    .maybeSingle();

  let progress: SeriesProgress | null = null;
  if (show) {
    const { data: seasons } = await supabase
      .from("watch_entries")
      .select("season")
      .eq("title_id", show.title_id)
      .eq("kind", "season");
    progress = {
      status: show.status,
      rating: show.rating,
      currentSeason: show.current_season,
      currentSeasonStartedAt: show.current_season_started_at,
      finishedSeasons: [...new Set((seasons ?? []).map((s) => s.season as number))].sort((a, b) => a - b),
    };
  }

  return Response.json({ details, progress } satisfies TitleResponse);
}
