"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { JOURNAL_TAG } from "@/lib/data/journal";
import * as field from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { getTitleDetails, type TitleType } from "@/lib/tmdb";

export type EntryFormState = { error: string | null };

/**
 * Saves one viewing. Title data is fetched again from TMDB here instead of
 * trusting what the browser sent.
 */
export async function createEntry(
  _prev: EntryFormState,
  formData: FormData,
): Promise<EntryFormState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return { error: "Oturumun kapanmış, tekrar giriş yap." };

  // --- Read and validate the form ---------------------------------------
  const type = formData.get("type");
  const tmdbId = field.int(formData, "tmdb_id");
  if ((type !== "movie" && type !== "tv") || !tmdbId) {
    return { error: "Önce bir film ya da dizi seç." };
  }

  const watchedAt = field.date(formData, "watched_at");
  if (watchedAt === false) return { error: "Tarih geçersiz." };

  const mood = field.mood(formData, "mood");
  if (mood === false) return { error: "Duygu geçersiz." };

  const note = field.text(formData, "note", 280);
  const privateNote = field.text(formData, "private_note", 2000);
  const isRewatch = field.checkbox(formData, "is_rewatch");

  let details;
  try {
    details = await getTitleDetails(type as TitleType, tmdbId);
  } catch (error) {
    console.error(error);
    return { error: "TMDB'ye ulaşılamadı, biraz sonra tekrar dene." };
  }

  let entry: Record<string, unknown>;
  let isFinale = false;
  if (type === "movie") {
    const atCinema = field.checkbox(formData, "at_cinema");
    entry = {
      kind: "movie",
      rating: field.rating(formData, "rating"),
      at_cinema: atCinema,
      cinema_name: atCinema ? field.text(formData, "cinema_name", 80) : null,
    };
  } else {
    const season = field.int(formData, "season");
    const episode = field.int(formData, "episode");
    const seasonInfo = details.seasons.find((s) => s.number === season);
    if (!seasonInfo || !episode || episode < 1 || episode > seasonInfo.episodeCount) {
      return { error: "Sezon ya da bölüm numarası bu diziye uymuyor." };
    }
    const lastSeason = details.seasons.at(-1);
    isFinale = seasonInfo === lastSeason && episode === seasonInfo.episodeCount;
    entry = { kind: "episode", season, episode };
  }

  // --- Save ---------------------------------------------------------------
  // 1) Cache the title (insert, or refresh if it already exists)
  const { data: title, error: titleError } = await supabase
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
      },
      { onConflict: "tmdb_id,type" },
    )
    .select("id")
    .single();
  if (titleError || !title) {
    console.error(titleError);
    return { error: "Yapım kaydedilemedi." };
  }

  // 2) First episode of a series? Start tracking it (keeps the existing row otherwise)
  if (type === "tv") {
    const { error } = await supabase
      .from("shows")
      .upsert(
        { title_id: title.id, status: "watching", started_at: watchedAt },
        { onConflict: "user_id,title_id", ignoreDuplicates: true },
      );
    if (error) console.error(error);
  }

  // 3) The viewing itself
  const { data: saved, error: entryError } = await supabase
    .from("watch_entries")
    .insert({ ...entry, title_id: title.id, watched_at: watchedAt, mood, note, is_rewatch: isRewatch })
    .select("id")
    .single();
  if (entryError || !saved) {
    console.error(entryError);
    return { error: "Kayıt eklenemedi." };
  }

  // 4) Optional private note
  if (privateNote) {
    const { error } = await supabase
      .from("private_notes")
      .insert({ entry_id: saved.id, note: privateNote });
    if (error) console.error(error);
  }

  // Public pages show the new entry right away
  updateTag(JOURNAL_TAG);

  // The last episode of the last season: offer to close the series
  redirect(isFinale ? `/admin/shows/${title.id}?finished=1` : "/admin");
}
