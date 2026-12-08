"use server";

import { refresh } from "next/cache";
import * as field from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { logError } from "@/lib/log";

async function signedIn() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims ? supabase : null;
}

export async function toggleRead(formData: FormData) {
  const supabase = await signedIn();
  const id = field.int(formData, "id");
  if (!supabase || !id) return;
  const { error } = await supabase
    .from("suggestions")
    .update({ is_read: formData.get("is_read") !== "true" })
    .eq("id", id);
  if (error) logError("suggestions", error);
  refresh(); // the unread badge in the admin bar updates too
}

export async function deleteSuggestion(formData: FormData) {
  const supabase = await signedIn();
  const id = field.int(formData, "id");
  if (!supabase || !id) return;
  const { error } = await supabase.from("suggestions").delete().eq("id", id);
  if (error) logError("suggestions", error);
  refresh();
}
