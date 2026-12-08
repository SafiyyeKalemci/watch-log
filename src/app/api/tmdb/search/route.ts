import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { searchTitles } from "@/lib/tmdb";
import { logError } from "@/lib/log";

/** GET /api/tmdb/search?q=... (owner only, so the TMDB token can't be abused) */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return Response.json({ error: "unauthorized" }, { status: 401 });

  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (query.length < 2) return Response.json({ results: [] });

  try {
    return Response.json({ results: await searchTitles(query) });
  } catch (error) {
    logError("tmdb-search", error);
    return Response.json({ error: "tmdb_unavailable" }, { status: 502 });
  }
}
