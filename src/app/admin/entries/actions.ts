"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { JOURNAL_TAG } from "@/lib/data/journal";
import * as field from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { logError } from "@/lib/log";

export type EditState = { error: string | null };

type ExistingEntry = { id: number; titles: { type: "movie" | "tv" } };

export async function updateEntry(_prev: EditState, formData: FormData): Promise<EditState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return { error: "Oturumun kapanmış, tekrar giriş yap." };

  const id = field.int(formData, "id");
  if (!id) return { error: "Kayıt bulunamadı." };

  // The title type comes from the database, not from the form
  const { data, error: readError } = await supabase
    .from("watch_entries")
    .select("id, titles(type)")
    .eq("id", id)
    .maybeSingle();
  if (readError || !data) return { error: "Kayıt bulunamadı." };
  const existing = data as unknown as ExistingEntry;

  const unknownDate = field.checkbox(formData, "unknown_date");
  const watchedAt = unknownDate ? null : field.date(formData, "watched_at");
  if (watchedAt === false) return { error: "Tarih geçersiz." };

  const mood = field.mood(formData, "mood");
  if (mood === false) return { error: "Duygu geçersiz." };

  const changes: Record<string, unknown> = {
    watched_at: watchedAt,
    mood,
    note: field.text(formData, "note", 280),
    long_note: field.text(formData, "long_note", 5000),
    is_rewatch: field.checkbox(formData, "is_rewatch"),
  };

  if (existing.titles.type === "movie") {
    const atCinema = field.checkbox(formData, "at_cinema");
    changes.rating = field.rating(formData, "rating");
    changes.at_cinema = atCinema;
    changes.cinema_name = atCinema ? field.text(formData, "cinema_name", 80) : null;
  } else {
    // A season keeps its number; only the day it began can change
    const startedAt = field.date(formData, "started_at");
    if (startedAt === false) return { error: "Başlama tarihi geçersiz." };
    if (startedAt && watchedAt && startedAt > watchedAt) {
      return { error: "Sezon bittiği günden sonra başlamış olamaz." };
    }
    changes.started_at = startedAt;
    delete changes.is_rewatch;
  }

  const { error } = await supabase.from("watch_entries").update(changes).eq("id", id);
  if (error) {
    logError("entries", error);
    return { error: "Kayıt güncellenemedi." };
  }

  // Private note: write it, or remove it when emptied
  const privateNote = field.text(formData, "private_note", 2000);
  const { error: noteError } = privateNote
    ? await supabase.from("private_notes").upsert({ entry_id: id, note: privateNote }, { onConflict: "entry_id" })
    : await supabase.from("private_notes").delete().eq("entry_id", id);
  if (noteError) logError("entries", noteError);

  updateTag(JOURNAL_TAG);
  redirect("/admin");
}

export async function deleteEntry(formData: FormData) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login");

  const id = field.int(formData, "id");
  if (id) {
    // The private note goes with it (ON DELETE CASCADE)
    const { error } = await supabase.from("watch_entries").delete().eq("id", id);
    if (error) logError("entries", error);
    updateTag(JOURNAL_TAG);
  }
  redirect("/admin");
}
