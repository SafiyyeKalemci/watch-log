import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Poster } from "@/components/poster";
import { Stars } from "@/components/stars";
import { getShows } from "@/lib/data/shows";
import { shortDate } from "@/lib/format";
import { getMood } from "@/lib/moods";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Yönetim · watch-log" };

type RecentEntry = {
  id: number;
  kind: "movie" | "episode";
  season: number | null;
  episode: number | null;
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
        <span aria-hidden className="washi -top-2.5 left-10 w-28 -rotate-3 bg-[#D6C8EE]" />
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

/** One card per series I'm watching, straight to its next episode */
async function ContinueWatching() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  // proxy.ts already guards this route; this is a second layer
  if (!auth?.claims) redirect("/login");

  let shows;
  try {
    shows = await getShows(supabase, "watching");
  } catch (error) {
    console.error(error);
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
              href={s.next ? `/admin/new?type=tv&id=${s.tmdbId}` : `/admin/shows/${s.titleId}`}
              className="flex w-72 items-center gap-3 rounded-xl border border-line bg-card p-3 hover:border-ink-soft"
            >
              <Poster path={s.posterPath} title={s.title} width={46} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{s.title}</span>
                {s.next ? (
                  <span className="block text-sm text-ink-soft">
                    sıradaki: {s.next.season}. sezon {s.next.episode}. bölüm
                  </span>
                ) : (
                  <span className="block text-sm text-rose-ink">son bölüme geldin, durumu güncelle</span>
                )}
              </span>
              <span aria-hidden className="text-xl text-ink-soft">+</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function RecentEntries() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("watch_entries")
    .select("id, kind, season, episode, watched_at, rating, mood, note, at_cinema, cinema_name, titles(title, poster_path)")
    .order("created_at", { ascending: false })
    .limit(15);

  if (error) {
    console.error(error);
    return <p className="font-hand text-xl text-rose-ink">Kayıtlar yüklenemedi.</p>;
  }

  const entries = (data ?? []) as unknown as RecentEntry[];
  if (entries.length === 0) {
    return <p className="font-hand text-2xl text-ink-soft">defterin henüz boş, ilk kaydını ekle</p>;
  }

  return (
    <ul className="flex flex-col divide-y divide-line">
      {entries.map((e) => (
        <li key={e.id} className="py-2">
          <Link
            href={`/admin/entries/${e.id}`}
            className="block rounded-xl transition-colors hover:bg-card/70"
            aria-label={`${e.titles.title} kaydını düzenle`}
          >
            {e.at_cinema ? <TicketEntry entry={e} /> : <PlainEntry entry={e} />}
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
          <span className="font-bold">{e.titles.title}</span>
          <span className="text-sm text-ink-soft">
            {e.kind === "episode" ? `${e.season}. sezon · ${e.episode}. bölüm` : "film"}
          </span>
          {e.rating && <Stars rating={e.rating} size={19} />}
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

function MoodChip({ mood: key }: { mood: string | null }) {
  const mood = getMood(key);
  if (!mood) return null;
  return (
    <span className="rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: mood.bg, color: mood.fg }}>
      {mood.label}
    </span>
  );
}

/** A cinema visit, drawn as a ticket with a tear-off stub */
function TicketEntry({ entry: e }: { entry: RecentEntry }) {
  return (
    <div className="flex overflow-hidden rounded-xl border-[1.5px] border-dashed border-[#E79AAE] bg-card">
      <div className="flex min-w-0 flex-1 items-center gap-4 p-3">
        <Poster path={e.titles.poster_path} title={e.titles.title} width={52} />
        <div className="min-w-0">
          <p className="text-[11px] font-bold tracking-[0.15em] text-rose-ink">
            SİNEMA BİLETİ · {shortDate(e.watched_at).toLocaleUpperCase("tr-TR")}
          </p>
          <p className="truncate font-serif text-xl">{e.titles.title}</p>
          {e.note && <p className="truncate font-hand text-xl text-rose-ink">{e.note}</p>}
        </div>
      </div>
      <div className="flex w-32 shrink-0 flex-col items-center justify-center gap-1.5 border-l-[1.5px] border-dashed border-[#E79AAE] bg-[#F5C6D1]/60 px-2 py-3 text-center">
        {e.cinema_name && <span className="line-clamp-2 text-xs font-bold text-rose-ink">{e.cinema_name}</span>}
        {e.rating && <Stars rating={e.rating} size={19} />}
        <MoodChip mood={e.mood} />
      </div>
    </div>
  );
}
