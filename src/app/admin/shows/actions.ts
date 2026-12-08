"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { JOURNAL_TAG } from "@/lib/data/journal";
import * as field from "@/lib/form";
import { SHOW_STATUSES } from "@/lib/show-status";
import { createClient } from "@/lib/supabase/server";
import { logError } from "@/lib/log";

export type ShowFormState = { error: string | null };

const STATUS_KEYS = new Set<string>(SHOW_STATUSES.map((s) => s.key));

export async function updateShow(_prev: ShowFormState, formData: FormData): Promise<ShowFormState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return { error: "Oturumun kapanmış, tekrar giriş yap." };

  const titleId = field.int(formData, "title_id");
  const status = String(formData.get("status") ?? "");
  if (!titleId || !STATUS_KEYS.has(status)) return { error: "Geçersiz durum." };

  // "today" is worked out in the browser, in your own time zone
  const today = field.date(formData, "today");
  const { data: current } = await supabase
    .from("shows")
    .select("finished_at")
    .eq("title_id", titleId)
    .maybeSingle();

  const finishedAt =
    status === "completed" ? (current?.finished_at ?? (today || null)) : null;

  const { error } = await supabase
    .from("shows")
    .update({ status, rating: field.rating(formData, "rating"), finished_at: finishedAt })
    .eq("title_id", titleId);
  if (error) {
    logError("shows", error);
    return { error: "Dizi güncellenemedi." };
  }

  updateTag(JOURNAL_TAG);
  redirect("/admin/shows");
}
