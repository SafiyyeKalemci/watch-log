import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SITE_TIMEZONE } from "@/lib/config";
import { addDays, todayIn } from "@/lib/dates";
import { logError } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Günlük · watch-log" };

type Kind = "entry" | "show" | "watchlist" | "suggestion";

type LogLine = {
  id: number;
  at: string;
  kind: Kind;
  action: "created" | "updated" | "deleted";
  message: string;
  title_id: number | null;
};

const KINDS: { key: Kind; label: string; bg: string; fg: string }[] = [
  { key: "entry", label: "kayıt", bg: "#BFD7F0", fg: "#2C4A6E" },
  { key: "show", label: "dizi", bg: "#D6C8EE", fg: "#4B3A75" },
  { key: "watchlist", label: "liste", bg: "#FADFAE", fg: "#6E4C12" },
  { key: "suggestion", label: "öneri", bg: "#CDE8D5", fg: "#2F5A3E" },
];

const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: SITE_TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const dayLabel = new Intl.DateTimeFormat("tr-TR", { timeZone: SITE_TIMEZONE, day: "numeric", month: "long", weekday: "long" });
const time = new Intl.DateTimeFormat("tr-TR", { timeZone: SITE_TIMEZONE, hour: "2-digit", minute: "2-digit" });

export default function ActivityPage({ searchParams }: PageProps<"/admin/activity">) {
  return (
    <section className="paper-dots relative rounded-2xl border border-line p-6 sm:p-8">
      <span aria-hidden className="washi -top-2.5 left-10 w-28 -rotate-3 bg-[#BFD7F0]" />
      <h1 className="font-serif text-3xl">Günlük</h1>
      <p className="mb-5 mt-1 text-sm text-ink-soft">Sitede olan her şey, en yeni en üstte. Son 6 ay saklanır.</p>
      <Suspense fallback={<p className="text-ink-soft">Günlük açılıyor…</p>}>
        <Timeline searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Timeline({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const kind = KINDS.find((k) => k.key === query.kind)?.key ?? null;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login");

  let request = supabase
    .from("activity_log")
    .select("id, at, kind, action, message, title_id")
    .order("at", { ascending: false })
    .order("id", { ascending: false })
    .limit(300);
  if (kind) request = request.eq("kind", kind);

  const { data, error } = await request;
  if (error) {
    logError("activity", error);
    return <p className="font-hand text-xl text-rose-ink">Günlük yüklenemedi.</p>;
  }
  const lines = (data ?? []) as LogLine[];

  // Group by day, on the journal's calendar
  const today = todayIn(SITE_TIMEZONE);
  const yesterday = addDays(today, -1);
  const days = new Map<string, LogLine[]>();
  for (const line of lines) {
    const key = dayKey.format(new Date(line.at));
    if (!days.has(key)) days.set(key, []);
    days.get(key)!.push(line);
  }

  return (
    <>
      <nav aria-label="Günlük filtresi" className="mb-6 flex flex-wrap gap-2">
        <Link
          href="/admin/activity"
          aria-current={!kind ? "true" : undefined}
          className={`rounded-full px-3 py-1 text-[13px] font-bold ${
            !kind ? "bg-ink text-paper" : "border border-line bg-card hover:border-ink-soft"
          }`}
        >
          Hepsi
        </Link>
        {KINDS.map((k) => (
          <Link
            key={k.key}
            href={`/admin/activity?kind=${k.key}`}
            aria-current={kind === k.key ? "true" : undefined}
            className="rounded-full border-2 px-3 py-1 text-[13px] font-bold"
            style={{ background: k.bg, color: k.fg, borderColor: kind === k.key ? k.fg : "transparent" }}
          >
            {k.label}
          </Link>
        ))}
      </nav>

      {lines.length === 0 ? (
        <p className="font-hand text-2xl text-ink-soft">günlük şimdilik boş</p>
      ) : (
        <div className="flex flex-col gap-6">
          {[...days].map(([key, dayLines]) => (
            <section key={key}>
              <h2 className="mb-2 font-hand text-2xl text-ink-soft first-letter:uppercase">
                {key === today ? "bugün" : key === yesterday ? "dün" : dayLabel.format(new Date(dayLines[0].at))}
              </h2>
              <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-card px-4">
                {dayLines.map((line) => {
                  const k = KINDS.find((x) => x.key === line.kind)!;
                  const text = line.title_id ? (
                    <Link href={`/titles/${line.title_id}`} className="hover:underline">
                      {line.message}
                    </Link>
                  ) : (
                    line.message
                  );
                  return (
                    <li key={line.id} className="flex items-baseline gap-3 py-2.5">
                      <time dateTime={line.at} className="w-11 shrink-0 text-sm tabular-nums text-ink-soft">
                        {time.format(new Date(line.at))}
                      </time>
                      <span
                        className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold"
                        style={{ background: k.bg, color: k.fg }}
                      >
                        {k.label}
                      </span>
                      <span className={`min-w-0 ${line.action === "deleted" ? "text-ink-soft" : ""}`}>{text}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {lines.length === 300 && <p className="text-sm text-ink-soft">Son 300 satır gösteriliyor.</p>}
        </div>
      )}
    </>
  );
}
