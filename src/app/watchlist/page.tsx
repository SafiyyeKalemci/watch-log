import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageShell } from "@/components/page-shell";
import { PosterCard } from "@/components/poster-card";
import { getPublicLists, type WatchList } from "@/lib/data/watchlist";
import { shortDateOfTimestamp } from "@/lib/format";
import { getMood } from "@/lib/moods";
import { logError } from "@/lib/log";

export const metadata: Metadata = { title: "İzlenecekler · watch-log" };

export default function WatchlistPage({ searchParams }: PageProps<"/watchlist">) {
  return (
    <PageShell>
      <Suspense fallback={<p className="font-hand text-2xl text-ink-soft">liste açılıyor…</p>}>
        <Watchlist searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

async function Watchlist({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Read at request time (not at build time); the data itself is cached
  await connection();
  const query = await searchParams;

  let lists: WatchList[];
  try {
    lists = await getPublicLists();
  } catch (error) {
    logError("watchlist", error);
    return <p className="font-hand text-2xl text-rose-ink">Liste şu an açılamadı, biraz sonra tekrar dene.</p>;
  }

  // ?liste=12 opens that list; anything else opens the general one
  const wanted = Number(query.liste);
  const list = lists.find((l) => l.id === wanted) ?? lists[0];
  const items = list?.items ?? [];
  const priority = items.filter((i) => i.is_priority).length;
  const mood = getMood(list?.color);

  return (
    <section className="paper-dots relative rounded-2xl border border-line px-5 pb-8 pt-8 sm:px-8">
      <span aria-hidden className="washi -top-2.5 left-10 w-28 -rotate-3 bg-[#F6CB7E]" />
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-hand text-2xl text-ink-soft">izlenecekler</p>
          <h1 className="font-serif text-4xl tracking-tight">Sırada bekleyenler</h1>
        </div>
        <p className="text-sm text-ink-soft">
          {items.length} yapım{priority ? ` · ${priority} öncelikli` : ""}
        </p>
      </div>

      {lists.length > 1 && (
        <nav aria-label="Listeler" className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1">
          {lists.map((l) => {
            const active = l.id === list?.id;
            const dot = getMood(l.color);
            return (
              <Link
                key={l.id}
                href={l.is_default ? "/watchlist" : `/watchlist?liste=${l.id}`}
                scroll={false}
                aria-current={active ? "page" : undefined}
                className={`flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm font-bold ${
                  active ? "bg-ink text-paper" : "border border-line bg-card hover:border-ink-soft"
                }`}
              >
                {dot && <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: dot.bg }} />}
                {l.name}
                <span className="text-xs font-semibold opacity-70">{l.items.length}</span>
              </Link>
            );
          })}
        </nav>
      )}

      {list && !list.is_default && (list.description || mood) && (
        <div
          className="mb-6 rounded-xl border-l-[3px] px-4 py-2.5"
          style={{
            background: `color-mix(in srgb, ${mood?.bg ?? "#E6DCCB"} 25%, #FFFDF8)`,
            borderColor: mood ? `color-mix(in srgb, ${mood.bg} 65%, ${mood.fg})` : "#B9AE9C",
            color: mood?.fg ?? "#3E3A4F",
          }}
        >
          <p className="font-serif text-xl">{list.name}</p>
          {list.description && <p className="text-sm">{list.description}</p>}
        </div>
      )}

      {items.length === 0 ? (
        <p className="font-hand text-2xl text-ink-soft">liste şimdilik boş</p>
      ) : (
        <ul className="grid grid-cols-3 gap-x-4 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">
          {items.map((item) => (
            <li key={item.id} className="relative">
              {item.is_priority && (
                <span className="absolute -right-1.5 -top-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-[#F6CB7E] text-sm text-[#9A6A1F] shadow-[0_0_0_2px_var(--color-paper)]">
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
