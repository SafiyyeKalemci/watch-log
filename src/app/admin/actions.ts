"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { JOURNAL_TAG } from "@/lib/data/journal";
import * as field from "@/lib/form";
import { logError } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

/** "Sonra" on a new-season notice: hides it until a later season comes out */
export async function dismissNewSeason(formData: FormData) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const titleId = field.int(formData, "title_id");
  const season = field.int(formData, "season");
  if (!auth?.claims || !titleId || !season) return;

  const { error } = await supabase.from("shows").update({ dismissed_season: season }).eq("title_id", titleId);
  if (error) logError("new-season", error);
  updateTag(JOURNAL_TAG);
}
