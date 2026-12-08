import { SITE_TIMEZONE } from "./config";

/** "2026-12-07" -> "7 Ara" (parsed as UTC so the day never shifts) */
export function shortDate(isoDate: string | null): string {
  if (!isoDate) return "tarih yok";
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T00:00:00Z`));
}


/** A timestamp as "7 Ara", on the journal's own calendar (not UTC) */
export function shortDateOfTimestamp(timestamp: string): string {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
    timeZone: SITE_TIMEZONE,
  }).format(new Date(timestamp));
}
