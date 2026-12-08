import { MOODS } from "./moods";

/** Small helpers for reading and validating FormData in Server Actions */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MOOD_KEYS = new Set<string>(MOODS.map((m) => m.key));

/** Trimmed text, cut to `max` characters; empty becomes null */
export function text(formData: FormData, key: string, max: number): string | null {
  const value = String(formData.get(key) ?? "").trim().slice(0, max);
  return value === "" ? null : value;
}

/** A whole number, or null */
export function int(formData: FormData, key: string): number | null {
  const value = Number(formData.get(key));
  return formData.get(key) !== null && Number.isInteger(value) ? value : null;
}

export function checkbox(formData: FormData, key: string): boolean {
  return formData.get(key) === "on";
}

/** YYYY-MM-DD or null; `false` when the value is present but malformed */
export function date(formData: FormData, key: string): string | null | false {
  const value = text(formData, key, 10);
  if (value === null) return null;
  return DATE_RE.test(value) ? value : false;
}

/** A mood key or null; `false` when unknown */
export function mood(formData: FormData, key: string): string | null | false {
  const value = text(formData, key, 20);
  if (value === null) return null;
  return MOOD_KEYS.has(value) ? value : false;
}

/** 1-10, anything else becomes null (no rating) */
export function rating(formData: FormData, key: string): number | null {
  const value = int(formData, key);
  return value !== null && value >= 1 && value <= 10 ? value : null;
}
