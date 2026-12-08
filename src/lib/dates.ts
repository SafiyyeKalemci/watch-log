/**
 * Date helpers that work on plain "YYYY-MM-DD" strings. All arithmetic is
 * done in UTC so a day never shifts because of the server's time zone.
 */

/** Today's date in the given time zone, as YYYY-MM-DD */
export function todayIn(timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function toUtc(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export function addDays(iso: string, days: number): string {
  const d = toUtc(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 0 = Monday ... 6 = Sunday */
export function weekdayIndex(iso: string): number {
  return (toUtc(iso).getUTCDay() + 6) % 7;
}

export function monthShort(iso: string): string {
  return new Intl.DateTimeFormat("tr-TR", { month: "short", timeZone: "UTC" }).format(toUtc(iso));
}

export function monthLong(iso: string): string {
  return new Intl.DateTimeFormat("tr-TR", { month: "long", timeZone: "UTC" }).format(toUtc(iso));
}

/** "7 Aralık, Pazartesi" */
export function longDate(iso: string): string {
  const d = toUtc(iso);
  const day = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", timeZone: "UTC" }).format(d);
  const weekday = new Intl.DateTimeFormat("tr-TR", { weekday: "long", timeZone: "UTC" }).format(d);
  return `${day}, ${weekday}`;
}
