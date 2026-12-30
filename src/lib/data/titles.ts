import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TitleDetails } from "@/lib/tmdb";

/**
 * Caches a TMDB title in our `titles` table (inserts it, or refreshes the
 * stored copy) and returns its id. Needs the signed-in client.
 */
export async function saveTitle(supabase: SupabaseClient, details: TitleDetails): Promise<number> {
  const { data, error } = await supabase
    .from("titles")
    .upsert(
      {
        tmdb_id: details.tmdbId,
        type: details.type,
        title: details.title,
        original_title: details.originalTitle,
        poster_path: details.posterPath,
        genres: details.genres,
        runtime: details.runtime,
        year: details.year,
        original_language: details.originalLanguage,
        countries: details.countries,
      },
      { onConflict: "tmdb_id,type" },
    )
    .select("id")
    .single();
  if (error || !data) throw error ?? new Error("Title was not saved");
  return data.id as number;
}
