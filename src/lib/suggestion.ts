/**
 * Reading and checking the public suggestion form. Pure, so it can be
 * unit-tested; the server action only adds the database insert.
 */

export type SuggestionKind = "watch" | "site";

export type Suggestion = {
  kind: SuggestionKind;
  message: string;
  name: string | null;
};

import { hasLink, hasRudeWord } from "./word-filter";

/** The longest suggestion, in characters (the database has the same limit) */
export const SUGGESTION_MAX = 750;

/** Faster than this and it's a bot, not a person typing */
export const MIN_FILL_MS = 3000;

export type ParsedSuggestion =
  | { status: "ok"; suggestion: Suggestion }
  /** Looks like a bot: thank it and drop the message without saying why */
  | { status: "spam" }
  | { status: "invalid"; error: string };

function clean(formData: FormData, key: string, max: number): string | null {
  const value = String(formData.get(key) ?? "").trim();
  return value === "" ? null : value.slice(0, max);
}

export function parseSuggestion(formData: FormData): ParsedSuggestion {
  // Honeypot: a field people never see, so only bots fill it in
  if (String(formData.get("website") ?? "") !== "") return { status: "spam" };

  // Time spent on the form, measured in the browser; missing means no JavaScript ran
  const elapsed = Number(formData.get("elapsed_ms"));
  if (!Number.isFinite(elapsed) || elapsed < MIN_FILL_MS) return { status: "spam" };

  const kind = formData.get("kind");
  if (kind !== "watch" && kind !== "site") return { status: "invalid", error: "Önerinin türünü seç." };

  const message = String(formData.get("message") ?? "").trim();
  if (message.length < 3) return { status: "invalid", error: "Biraz daha yazar mısın?" };
  if (message.length > SUGGESTION_MAX) {
    return { status: "invalid", error: `Öneri en fazla ${SUGGESTION_MAX} karakter olabilir.` };
  }

  const name = clean(formData, "name", 60);
  const text = `${message} ${name ?? ""}`;
  if (hasLink(text)) {
    return { status: "invalid", error: "Mesaja bağlantı eklenemez; film ya da dizinin adını yazman yeterli." };
  }
  if (hasRudeWord(text)) {
    return { status: "invalid", error: "Mesajında uygun olmayan bir kelime var, değiştirip tekrar dener misin?" };
  }

  return { status: "ok", suggestion: { kind, message, name } };
}
