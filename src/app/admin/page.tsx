import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MoodChip } from "@/components/mood-chip";
import { NotebookCard } from "@/components/notebook-card";
import { Poster } from "@/components/poster";
import { Stars } from "@/components/stars";
import { Ticket } from "@/components/ticket";
import { getShows, type ShowSummary } from "@/lib/data/shows";
import { shortDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { logError } from "@/lib/log";

export const metadata: Metadata = { title: "Yönetim · watch-log" };

type RecentEntry = {
  id: number;
  kind: "movie" | "season";
  season: number | null;
  watched_at: string | null;
  rating: number | null;
  mood: string | null;
  note: string | null;
  at_cinema: boolean;
  cinema_name: string | null;
  titles: { title: string; poster_path: string | null };
};

export default function AdminPage() {
  return (
    <>
      <Suspense fallback={null}>
        <ContinueWatching />
      </Suspense>

      <section className="paper-dots relative rounded-2xl border border-line p-6 sm:p-8">
        <span aria-hidden className="washi -top-2.5 left-10 w-28 -rotate-3 bg-[#BFA9E6]" />
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 className="font-serif text-2xl">Son kayıtlar</h2>
          <span className="text-sm text-ink-soft">düzenlemek için dokun</span>
        </div>
        <Suspense fallback={<p className="text-ink-soft">Defter açılıyor…</p>}>
          <RecentEntries />
        </Suspense>
      </section>
    </>
  );
}

/** One card per series I'm watching; tap to update its seasons */
async function ContinueWatching() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  // proxy.ts already guards this route; this is a second layer
  if (!auth?.claims) redirect("/login");

  let shows;
  try {
    shows = await getShows(supabase, "watching");
  } catch (error) {
    logError("admin", error);
    return null;
  }
  if (shows.length === 0) return null;

  return (
    <section>
      <h2 className="mb-3 font-hand text-2xl text-ink-soft">izlemeye devam</h2>
      <ul className="flex gap-3 overflow-x-auto pb-2">
        {shows.map((s) => (
          <li key={s.titleId} className="shrink-0">
            <Link
              href={`/admin/new?type=tv&id=${s.tmdbId}`}
              className="flex w-72 items-center gap-3 rounded-xl border border-line bg-card p-3 hover:border-ink-soft"
            >
              <Poster path={s.posterPath} title={s.title} width={46} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{s.title}</span>
                <span className="block text-sm text-ink-soft">{progressLine(s)}</span>
              </span>
              <span aria-hidden className="text-xl text-ink-soft">+</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "3. sezondasın · 2 / 5 sezon bitti" */
function progressLine(s: ShowSummary): string {
  const done = `${s.finishedSeasons.length}${s.seasons ? ` / ${s.seasons.length}` : ""} sezon bitti`;
  return s.currentSeason ? `${s.currentSeason}. sezondasın · ${done}` : `sezon arası · ${done}`;
}

async function RecentEntries() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("watch_entries")
    .select("id, kind, season, watched_at, rating, mood, note, at_cinema, cinema_name, titles(title, poster_path)")
    .order("created_at", { ascending: false })
    .limit(15);

  if (error) {
    logError("admin", error);
    return <p className="font-hand text-xl text-rose-ink">Kayıtlar yüklenemedi.</p>;
  }

  const entries = (data ?? []) as unknown as RecentEntry[];
  if (entries.length === 0) {
    return <p className="font-hand text-2xl text-ink-soft">defterin henüz boş, ilk kaydını ekle</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {entries.map((e) => (
        <li key={e.id}>
          <Link
            href={`/admin/entries/${e.id}`}
            className="block transition-transform hover:-translate-y-0.5"
            aria-label={`${e.titles.title} kaydını düzenle`}
          >
            {e.at_cinema ? (
              <Ticket entry={e} />
            ) : (
              <NotebookCard mood={e.mood}>
                <PlainEntry entry={e} />
              </NotebookCard>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function PlainEntry({ entry: e }: { entry: RecentEntry }) {
  return (
    <div className="flex items-center gap-4 p-1">
      <Poster path={e.titles.poster_path} title={e.titles.title} width={40} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-3">
          <span className="text-lg font-bold">{e.titles.title}</span>
          <span className="text-sm text-ink-soft">
            {e.kind === "season" ? `${e.season}. sezon bitti` : "film"}
          </span>
          {e.rating && <Stars rating={e.rating} />}
        </p>
        {e.note && <p className="truncate font-hand text-xl text-ink-soft">{e.note}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-sm text-ink-soft">{shortDate(e.watched_at)}</span>
        <MoodChip mood={e.mood} />
      </div>
    </div>
  );
}
