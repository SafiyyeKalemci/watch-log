"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { JOURNAL_TAG } from "@/lib/data/journal";
import { saveTitle } from "@/lib/data/titles";
import * as field from "@/lib/form";
import { MOODS } from "@/lib/moods";
import { createClient } from "@/lib/supabase/server";
import { getTitleDetails, type TitleType } from "@/lib/tmdb";
import { logError } from "@/lib/log";

export type AddResult = { ok: boolean; message: string };

async function signedIn() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims ? supabase : null;
}

/** Adds a TMDB title to a list (title data is fetched again on the server) */
export async function addToWatchlist(type: TitleType, tmdbId: number, listId: number | null): Promise<AddResult> {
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

  // RLS only lets it onto one of my own lists; without one the general list is used (made if needed)
  const { error } = await supabase.from("watchlist").insert({ title_id: titleId, ...(listId ? { list_id: listId } : {}) });
  if (error?.code === "23505") return { ok: false, message: `${title} zaten bu listede.` };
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

// --- Lists -------------------------------------------------------------------

const MOOD_KEYS = new Set<string>(MOODS.map((m) => m.key));
const listHref = (id: number) => `/admin/watchlist?liste=${id}`;

/** Puts a title that's already on one list onto another */
export async function addTitleToList(formData: FormData) {
  const supabase = await signedIn();
  const titleId = field.int(formData, "title_id");
  const listId = field.int(formData, "list_id");
  if (!supabase || !titleId || !listId) return;
  const { error } = await supabase.from("watchlist").insert({ title_id: titleId, list_id: listId });
  if (error && error.code !== "23505") logError("watchlist", error);
  updateTag(JOURNAL_TAG);
}

export type ListState = { error: string | null; saved?: boolean };

/** Reads name, description, color and visibility from the list form */
function listFields(formData: FormData) {
  const color = String(formData.get("color") ?? "");
  const fields: Record<string, unknown> = {
    description: field.text(formData, "description", 160),
    color: MOOD_KEYS.has(color) ? color : null,
  };
  // The general list keeps its name and stays public; the form doesn't send those for it
  if (formData.has("name")) fields.name = field.text(formData, "name", 60);
  if (formData.has("is_public")) fields.is_public = formData.get("is_public") === "true";
  return fields;
}

export async function createList(_prev: ListState, formData: FormData): Promise<ListState> {
  const supabase = await signedIn();
  if (!supabase) return { error: "Oturumun kapanmış, tekrar giriş yap." };
  const fields = listFields(formData);
  if (!fields.name) return { error: "Listeye bir ad ver." };

  const { data, error } = await supabase.from("lists").insert(fields).select("id").single();
  if (error?.code === "23505") return { error: "Bu adda bir listen zaten var." };
  if (error || !data) {
    logError("lists", error);
    return { error: "Liste oluşturulamadı." };
  }
  updateTag(JOURNAL_TAG);
  redirect(listHref(data.id));
}

export async function updateList(_prev: ListState, formData: FormData): Promise<ListState> {
  const supabase = await signedIn();
  if (!supabase) return { error: "Oturumun kapanmış, tekrar giriş yap." };
  const id = field.int(formData, "id");
  if (!id) return { error: "Liste bulunamadı." };

  const changes = listFields(formData);
  if ("name" in changes && !changes.name) return { error: "Listeye bir ad ver." };

  const { error } = await supabase.from("lists").update(changes).eq("id", id);
  if (error?.code === "23505") return { error: "Bu adda bir listen zaten var." };
  if (error) {
    logError("lists", error);
    return { error: "Liste kaydedilemedi." };
  }
  updateTag(JOURNAL_TAG);
  return { error: null, saved: true };
}

export async function deleteList(formData: FormData) {
  const supabase = await signedIn();
  const id = field.int(formData, "id");
  if (!supabase || !id) return;
  // Everything on it goes too (ON DELETE CASCADE); the general list refuses (P0002)
  const { error } = await supabase.from("lists").delete().eq("id", id);
  if (error) logError("lists", error);
  updateTag(JOURNAL_TAG);
  redirect("/admin/watchlist");
}
