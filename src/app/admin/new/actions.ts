"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { JOURNAL_TAG } from "@/lib/data/journal";
import { saveTitle } from "@/lib/data/titles";
import * as field from "@/lib/form";
import { planSeriesUpdate, type SeriesInput } from "@/lib/seasons";
import { SHOW_STATUSES } from "@/lib/show-status";
import { createClient } from "@/lib/supabase/server";
import { getTitleDetails, type TitleDetails, type TitleType } from "@/lib/tmdb";
import { logError } from "@/lib/log";

export type EntryFormState = { error: string | null };

const STATUS_KEYS = new Set<string>(SHOW_STATUSES.map((s) => s.key));

/**
 * Saves a film viewing, or the state of a series: seasons finished, the
 * season in progress, its status and overall rating. Title data is fetched
 * again from TMDB here instead of trusting what the browser sent.
 */
export async function createEntry(_prev: EntryFormState, formData: FormData): Promise<EntryFormState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return { error: "Oturumun kapanmış, tekrar giriş yap." };

  const type = formData.get("type");
  const tmdbId = field.int(formData, "tmdb_id");
  if ((type !== "movie" && type !== "tv") || !tmdbId) {
    return { error: "Önce bir film ya da dizi seç." };
  }

  const watchedAt = field.date(formData, "watched_at");
  if (watchedAt === false) return { error: "Tarih geçersiz." };
  const mood = field.mood(formData, "mood");
  if (mood === false) return { error: "Duygu geçersiz." };

  let details: TitleDetails;
  try {
    details = await getTitleDetails(type as TitleType, tmdbId);
  } catch (error) {
    logError("new-entry", error);
    return { error: "TMDB'ye ulaşılamadı, biraz sonra tekrar dene." };
  }

  let titleId: number;
  try {
    titleId = await saveTitle(supabase, details);
  } catch (error) {
    logError("new-entry", error);
    return { error: "Yapım kaydedilemedi." };
  }

  const shared = {
    watchedAt,
    mood,
    note: field.text(formData, "note", 280),
    longNote: field.text(formData, "long_note", 5000),
    privateNote: field.text(formData, "private_note", 2000),
  };
  const result =
    type === "movie"
      ? await saveFilm(supabase, formData, titleId, shared)
      : await saveSeries(supabase, formData, titleId, details, shared);
  if (result.error) return result;

  // Watched or started: off the watchlist
  const { error: listError } = await supabase.from("watchlist").delete().eq("title_id", titleId);
  if (listError) logError("new-entry", listError);

  // Public pages show the change right away
  updateTag(JOURNAL_TAG);
  redirect("/admin");
}

type Shared = {
  watchedAt: string | null;
  mood: string | null;
  note: string | null;
  longNote: string | null;
  privateNote: string | null;
};

async function saveFilm(
  supabase: SupabaseClient,
  formData: FormData,
  titleId: number,
  { watchedAt, mood, note, longNote, privateNote }: Shared,
): Promise<EntryFormState> {
  const atCinema = field.checkbox(formData, "at_cinema");
  const { data: saved, error } = await supabase
    .from("watch_entries")
    .insert({
      title_id: titleId,
      kind: "movie",
      watched_at: watchedAt,
      rating: field.rating(formData, "rating"),
      mood,
      note,
      long_note: longNote,
      is_rewatch: field.checkbox(formData, "is_rewatch"),
      at_cinema: atCinema,
      cinema_name: atCinema ? field.text(formData, "cinema_name", 80) : null,
    })
    .select("id")
    .single();
  if (error || !saved) {
    logError("new-entry", error);
    return { error: "Kayıt eklenemedi." };
  }

  await savePrivateNotes(supabase, [saved.id], privateNote);
  return { error: null };
}

async function saveSeries(
  supabase: SupabaseClient,
  formData: FormData,
  titleId: number,
  details: TitleDetails,
  { watchedAt, mood, note, longNote, privateNote }: Shared,
): Promise<EntryFormState> {
  const status = String(formData.get("status") ?? "");
  if (!STATUS_KEYS.has(status)) return { error: "Durum geçersiz." };
  // "today" is worked out in the browser, in your own time zone
  const today = field.date(formData, "today");
  if (!today) return { error: "Tarih geçersiz." };

  const { data: show, error: showError } = await supabase
    .from("shows")
    .select("status, current_season, current_season_started_at, started_at")
    .eq("title_id", titleId)
    .maybeSingle();
  if (showError) {
    logError("new-entry", showError);
    return { error: "Dizi okunamadı." };
  }
  const { data: done, error: doneError } = await supabase
    .from("watch_entries")
    .select("season")
    .eq("title_id", titleId)
    .eq("kind", "season");
  if (doneError) {
    logError("new-entry", doneError);
    return { error: "Dizi okunamadı." };
  }

  const plan = planSeriesUpdate({
    seasons: details.seasons.map((s) => s.number),
    previous: show
      ? {
          status: show.status,
          currentSeason: show.current_season,
          currentSeasonStartedAt: show.current_season_started_at,
          finishedSeasons: (done ?? []).map((d) => d.season as number),
        }
      : null,
    newlyDone: formData.getAll("done").map(Number).filter(Number.isInteger),
    current: field.int(formData, "current") || null,
    status: status as SeriesInput["status"],
    finishedAt: watchedAt,
    today,
  });
  if ("error" in plan) return plan;

  // 1) The show first, so the activity log and watchlist see it started
  // The rating is only on the form once the series is finished or dropped;
  // leave a saved rating alone when it isn't sent
  const rating = formData.has("rating") ? { rating: field.rating(formData, "rating") } : {};
  const { error: saveError } = show
    ? await supabase.from("shows").update({ ...plan.show, ...rating }).eq("title_id", titleId)
    : await supabase.from("shows").insert({
        ...plan.show,
        ...rating,
        title_id: titleId,
        started_at: plan.show.current_season_started_at ?? watchedAt,
      });
  if (saveError) {
    logError("new-entry", saveError);
    return { error: "Dizi kaydedilemedi." };
  }

  // 2) One entry per finished season, sharing the day, mood and note
  if (plan.finished.length > 0) {
    const { data: saved, error } = await supabase
      .from("watch_entries")
      .insert(plan.finished.map((f) => ({ ...f, title_id: titleId, kind: "season", mood, note, long_note: longNote })))
      .select("id");
    if (error || !saved) {
      logError("new-entry", error);
      return {
        error: error?.code === "23505" ? "Bu sezonu daha önce bitirmişsin." : "Sezon kaydı eklenemedi.",
      };
    }
    await savePrivateNotes(
      supabase,
      saved.map((s) => s.id as number),
      privateNote,
    );
  }

  return { error: null };
}

/** The same private note on each new entry */
async function savePrivateNotes(supabase: SupabaseClient, entryIds: number[], note: string | null) {
  if (!note || entryIds.length === 0) return;
  const { error } = await supabase.from("private_notes").insert(entryIds.map((id) => ({ entry_id: id, note })));
  if (error) logError("new-entry", error);
}
