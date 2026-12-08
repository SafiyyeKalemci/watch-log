"use server";

import { createPublicClient } from "@/lib/supabase/public";
import { parseSuggestion } from "@/lib/suggestion";
import { logError } from "@/lib/log";

export type SuggestionState = { status: "idle" | "sent" | "error"; message: string | null };

/** Saves a suggestion as a visitor would: the database lets it write, never read */
export async function sendSuggestion(_prev: SuggestionState, formData: FormData): Promise<SuggestionState> {
  const parsed = parseSuggestion(formData);

  // Bots get the same thank-you as people, so they learn nothing
  if (parsed.status === "spam") return { status: "sent", message: null };
  if (parsed.status === "invalid") return { status: "error", message: parsed.error };

  const { error } = await createPublicClient().from("suggestions").insert(parsed.suggestion);
  if (error?.code === "P0001") {
    return { status: "error", message: "Şu an çok fazla öneri geldi, biraz sonra tekrar dener misin?" };
  }
  if (error) {
    logError("suggestions", error);
    return { status: "error", message: "Öneri gönderilemedi, biraz sonra tekrar dener misin?" };
  }
  return { status: "sent", message: null };
}
