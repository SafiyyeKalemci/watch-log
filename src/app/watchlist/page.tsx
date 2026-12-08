import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageShell } from "@/components/page-shell";
import { PosterCard } from "@/components/poster-card";
import { getWatchlist, type WatchlistItem } from "@/lib/data/watchlist";
import { shortDateOfTimestamp } from "@/lib/format";
import { logError } from "@/lib/log";

export const metadata: Metadata = { title: "İzlenecekler · watch-log" };

export default function WatchlistPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="font-hand text-2xl text-ink-soft">liste açılıyor…</p>}>
        <Watchlist />
      </Suspense>
    </PageShell>
  );
}

async function Watchlist() {
  // Read at request time (not at build time); the data itself is cached
  await connection();

  let items: WatchlistItem[];
  try {
    items = await getWatchlist();
  } catch (error) {
    logError("watchlist", error);
    return <p className="font-hand text-2xl text-rose-ink">Liste şu an açılamadı, biraz sonra tekrar dene.</p>;
  }

  const priority = items.filter((i) => i.is_priority).length;

  return (
    <section className="paper-dots relative rounded-2xl border border-line px-5 pb-8 pt-8 sm:px-8">
      <span aria-hidden className="washi -top-2.5 left-10 w-28 -rotate-3 bg-[#FADFAE]" />
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-hand text-2xl text-ink-soft">izlenecekler</p>
          <h1 className="font-serif text-4xl tracking-tight">Sırada bekleyenler</h1>
        </div>
        <p className="text-sm text-ink-soft">
          {items.length} yapım{priority ? ` · ${priority} öncelikli` : ""}
        </p>
      </div>

      {items.length === 0 ? (
        <p className="font-hand text-2xl text-ink-soft">liste şimdilik boş</p>
      ) : (
        <ul className="grid grid-cols-3 gap-x-4 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">
          {items.map((item) => (
            <li key={item.id} className="relative">
              {item.is_priority && (
                <span className="absolute -right-1.5 -top-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-[#FADFAE] text-sm text-[#9A6A1F] shadow-[0_0_0_2px_var(--color-paper)]">
                  <span aria-hidden>★</span>
                  <span className="sr-only">öncelikli</span>
                </span>
              )}
              <PosterCard id={item.titles.id} title={item.titles.title} posterPath={item.titles.poster_path}>
                <p className="mt-2 line-clamp-2 text-sm font-bold leading-snug">{item.titles.title}</p>
                <p className="text-xs text-ink-soft">
                  {item.titles.type === "movie" ? "Film" : "Dizi"}
                  {item.titles.year ? ` · ${item.titles.year}` : ""} · {shortDateOfTimestamp(item.added_at)}
                </p>
                {item.note && <p className="mt-1 font-hand text-lg leading-tight text-ink-soft">{item.note}</p>}
              </PosterCard>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
