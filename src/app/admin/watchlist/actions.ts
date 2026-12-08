"use server";

import { updateTag } from "next/cache";
import { JOURNAL_TAG } from "@/lib/data/journal";
import { saveTitle } from "@/lib/data/titles";
import * as field from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { getTitleDetails, type TitleType } from "@/lib/tmdb";
import { logError } from "@/lib/log";

export type AddResult = { ok: boolean; message: string };

async function signedIn() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims ? supabase : null;
}

/** Adds a TMDB title to the watchlist (title data is fetched again on the server) */
export async function addToWatchlist(type: TitleType, tmdbId: number): Promise<AddResult> {
  const supabase = await signedIn();
  if (!supabase) return { ok: false, message: "Oturumun kapanmış, tekrar giriş yap." };
  if ((type !== "movie" && type !== "tv") || !Number.isInteger(tmdbId) || tmdbId <= 0) {
    return { ok: false, message: "Geçersiz yapım." };
  }

  let titleId: number;
  let title: string;
  try {
    const details = await getTitleDetails(type, tmdbId);
    titleId = await saveTitle(supabase, details);
    title = details.title;
  } catch (error) {
    logError("watchlist", error);
    return { ok: false, message: "Yapım kaydedilemedi, tekrar dene." };
  }

  const { error } = await supabase.from("watchlist").insert({ title_id: titleId });
  if (error?.code === "23505") return { ok: false, message: `${title} zaten listende.` };
  if (error) {
    logError("watchlist", error);
    return { ok: false, message: "Listeye eklenemedi." };
  }

  updateTag(JOURNAL_TAG);
  return { ok: true, message: `${title} listeye eklendi.` };
}

export async function togglePriority(formData: FormData) {
  const supabase = await signedIn();
  const id = field.int(formData, "id");
  if (!supabase || !id) return;
  const { error } = await supabase
    .from("watchlist")
    .update({ is_priority: formData.get("is_priority") !== "true" })
    .eq("id", id);
  if (error) logError("watchlist", error);
  updateTag(JOURNAL_TAG);
}

export async function updateWatchNote(formData: FormData) {
  const supabase = await signedIn();
  const id = field.int(formData, "id");
  if (!supabase || !id) return;
  const { error } = await supabase
    .from("watchlist")
    .update({ note: field.text(formData, "note", 280) })
    .eq("id", id);
  if (error) logError("watchlist", error);
  updateTag(JOURNAL_TAG);
}

export async function removeFromWatchlist(formData: FormData) {
  const supabase = await signedIn();
  const id = field.int(formData, "id");
  if (!supabase || !id) return;
  const { error } = await supabase.from("watchlist").delete().eq("id", id);
  if (error) logError("watchlist", error);
  updateTag(JOURNAL_TAG);
}
