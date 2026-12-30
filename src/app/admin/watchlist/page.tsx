import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Poster } from "@/components/poster";
import { sortItems } from "@/lib/data/watchlist";
import { shortDateOfTimestamp } from "@/lib/format";
import { getMood, type MoodKey } from "@/lib/moods";
import { createClient } from "@/lib/supabase/server";
import { removeFromWatchlist, togglePriority } from "./actions";
import { AddToList, DeleteList, ListSettings } from "./list-forms";
import { NoteEditor } from "./note-editor";
import { WatchlistAdder } from "./watchlist-adder";
import { logError } from "@/lib/log";

export const metadata: Metadata = { title: "Listem · watch-log" };

type List = {
  id: number;
  name: string;
  description: string | null;
  color: MoodKey | null;
  is_public: boolean;
  is_default: boolean;
};

type Item = {
  id: number;
  list_id: number;
  title_id: number;
  note: string | null;
  is_priority: boolean;
  added_at: string;
  titles: { tmdb_id: number; type: "movie" | "tv"; title: string; year: number | null; poster_path: string | null };
};

export default function AdminWatchlistPage({ searchParams }: PageProps<"/admin/watchlist">) {
  return (
    <Suspense fallback={<p className="text-ink-soft">Listeler açılıyor…</p>}>
      <Lists searchParams={searchParams} />
    </Suspense>
  );
}

async function Lists({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login");
  const query = await searchParams;

  const [listsResult, itemsResult] = await Promise.all([
    supabase
      .from("lists")
      .select("id, name, description, color, is_public, is_default")
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: true }),
    supabase
      .from("watchlist")
      .select("id, list_id, title_id, note, is_priority, added_at, titles(tmdb_id, type, title, year, poster_path)"),
  ]);
  if (listsResult.error || itemsResult.error) {
    logError("watchlist", listsResult.error ?? itemsResult.error);
    return <p className="font-hand text-xl text-rose-ink">Listeler yüklenemedi.</p>;
  }

  const lists = (listsResult.data ?? []) as List[];
  const allItems = (itemsResult.data ?? []) as unknown as Item[];
  const creating = query.liste === "yeni";
  const wanted = Number(query.liste);
  // The general list is made on the first add; until then there may be no list at all
  const list = lists.find((l) => l.id === wanted) ?? lists[0] ?? null;
  const items = sortItems(allItems.filter((i) => i.list_id === list?.id));
  const listsOf = (titleId: number) => allItems.filter((i) => i.title_id === titleId).map((i) => i.list_id);
  const nameOf = new Map(lists.map((l) => [l.id, l.name]));

  return (
    <>
      <nav aria-label="Listelerim" className="-mx-1 flex flex-wrap items-center gap-2 px-1">
        {lists.map((l) => {
          const active = !creating && l.id === list?.id;
          const dot = getMood(l.color);
          const count = allItems.filter((i) => i.list_id === l.id).length;
          return (
            <Link
              key={l.id}
              href={`/admin/watchlist?liste=${l.id}`}
              aria-current={active ? "page" : undefined}
              className={`flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm font-bold ${
                active ? "bg-ink text-paper" : "border border-line bg-card hover:border-ink-soft"
              }`}
            >
              {dot && <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: dot.bg }} />}
              {!l.is_public && <span aria-label="yalnızca sen görürsün">🔒</span>}
              {l.name}
              <span className="text-xs font-semibold opacity-70">{count}</span>
            </Link>
          );
        })}
        <Link
          href="/admin/watchlist?liste=yeni"
          aria-current={creating ? "page" : undefined}
          className={`flex h-9 shrink-0 items-center rounded-full px-3.5 text-sm font-bold ${
            creating
              ? "bg-ink text-paper"
              : "border-[1.5px] border-dashed border-ink-soft/50 text-rose-ink hover:border-rose-ink"
          }`}
        >
          + Yeni liste
        </Link>
      </nav>

      {/* A new list: only its empty form, nothing of the list picked before */}
      {creating && (
        <section className="paper-dots relative flex flex-col gap-6 rounded-2xl border border-line p-6 sm:p-8">
          <span aria-hidden className="washi -top-2.5 left-10 w-28 -rotate-3" style={{ background: "#F6CB7E" }} />
          <h1 className="font-serif text-3xl">Yeni liste</h1>
          <ListSettings list={null} />
        </section>
      )}

      {!creating && list && (
        <section className="paper-dots relative flex flex-col gap-6 rounded-2xl border border-line p-6 sm:p-8">
          <span
            aria-hidden
            className="washi -top-2.5 left-10 w-28 -rotate-3"
            style={{ background: getMood(list.color)?.bg ?? "#F6CB7E" }}
          />
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h1 className="font-serif text-3xl">{list.name}</h1>
            {!list.is_default && <DeleteList id={list.id} name={list.name} count={items.length} />}
          </div>
          <ListSettings key={list.id} list={list} />
        </section>
      )}

      {!creating && (
        <section className="rounded-2xl border border-line bg-paper p-5 sm:p-6">
          <WatchlistAdder key={list?.id ?? 0} listId={list?.id ?? null} listName={list?.name ?? "Genel"} />
        </section>
      )}

      {creating ? null : items.length === 0 ? (
        <p className="font-hand text-2xl text-ink-soft">bu liste boş, yukarıdan bir şey ekle</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-paper px-4 sm:px-6">
          {items.map((item) => {
            const onLists = listsOf(item.title_id);
            const others = onLists.filter((id) => id !== list?.id);
            const free = lists.filter((l) => !onLists.includes(l.id));
            return (
              <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
                <Poster path={item.titles.poster_path} title={item.titles.title} width={46} />
                <div className="min-w-0 flex-[1_1_200px]">
                  <p className="font-bold">
                    {item.is_priority && <span className="mr-1.5 text-[#D19A2A]">★</span>}
                    {item.titles.title}
                  </p>
                  <p className="text-xs text-ink-soft">
                    {item.titles.type === "movie" ? "Film" : "Dizi"}
                    {item.titles.year ? ` · ${item.titles.year}` : ""} · eklendi {shortDateOfTimestamp(item.added_at)}
                  </p>
                  <NoteEditor id={item.id} note={item.note} />
                  {/* The other lists it's on, and a way onto one more */}
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {others.map((id) => (
                      <Link
                        key={id}
                        href={`/admin/watchlist?liste=${id}`}
                        className="rounded-full bg-[#EAE2D4] px-2.5 py-0.5 text-xs font-semibold text-ink-soft hover:text-ink"
                      >
                        {nameOf.get(id)}
                      </Link>
                    ))}
                    <AddToList titleId={item.title_id} lists={free.map((l) => ({ id: l.id, name: l.name }))} />
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <form action={togglePriority}>
                    <input type="hidden" name="id" value={item.id} />
                    <input type="hidden" name="is_priority" value={String(item.is_priority)} />
                    <button
                      type="submit"
                      aria-label={item.is_priority ? "Öncelikten çıkar" : "Öncelikli yap"}
                      title={item.is_priority ? "Öncelikten çıkar" : "Öncelikli yap"}
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border text-lg transition-colors ${
                        item.is_priority
                          ? "border-[#D19A2A] bg-[#F6CB7E] text-[#9A6A1F] hover:bg-[#F5D08C]"
                          : "border-line bg-card text-ink-soft hover:border-[#D19A2A] hover:bg-[#F6CB7E]/60 hover:text-[#9A6A1F]"
                      }`}
                    >
                      ★
                    </button>
                  </form>
                  <Link
                    href={`/admin/new?type=${item.titles.type}&id=${item.titles.tmdb_id}`}
                    className="flex h-10 items-center rounded-xl bg-ink px-3 text-sm font-bold text-paper hover:opacity-90"
                  >
                    İzledim
                  </Link>
                  <form action={removeFromWatchlist}>
                    <input type="hidden" name="id" value={item.id} />
                    <button
                      type="submit"
                      className="h-10 rounded-xl px-3 text-sm font-bold text-ink-soft hover:text-rose-ink"
                    >
                      Çıkar
                    </button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
