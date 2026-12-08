import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Poster } from "@/components/poster";
import { shortDateOfTimestamp } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { removeFromWatchlist, togglePriority } from "./actions";
import { NoteEditor } from "./note-editor";
import { WatchlistAdder } from "./watchlist-adder";
import { logError } from "@/lib/log";

export const metadata: Metadata = { title: "Listem · watch-log" };

type Item = {
  id: number;
  note: string | null;
  is_priority: boolean;
  added_at: string;
  titles: { tmdb_id: number; type: "movie" | "tv"; title: string; year: number | null; poster_path: string | null };
};

export default function AdminWatchlistPage() {
  return (
    <>
      <section className="paper-dots relative rounded-2xl border border-line p-6 sm:p-8">
        <span aria-hidden className="washi -top-2.5 left-10 w-28 -rotate-3 bg-[#FADFAE]" />
        <h1 className="mb-4 font-serif text-3xl">İzlenecekler listem</h1>
        <WatchlistAdder />
      </section>

      <Suspense fallback={<p className="text-ink-soft">Liste açılıyor…</p>}>
        <List />
      </Suspense>
    </>
  );
}

async function List() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login");

  const { data, error } = await supabase
    .from("watchlist")
    .select("id, note, is_priority, added_at, titles(tmdb_id, type, title, year, poster_path)")
    .order("is_priority", { ascending: false })
    .order("added_at", { ascending: false });
  if (error) {
    logError("watchlist", error);
    return <p className="font-hand text-xl text-rose-ink">Liste yüklenemedi.</p>;
  }

  const items = (data ?? []) as unknown as Item[];
  if (items.length === 0) {
    return <p className="font-hand text-2xl text-ink-soft">listen boş, yukarıdan bir şey ekle</p>;
  }

  return (
    <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-paper px-4 sm:px-6">
      {items.map((item) => (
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
                    ? "border-[#D19A2A] bg-[#FADFAE] text-[#9A6A1F] hover:bg-[#F5D08C]"
                    : "border-line bg-card text-ink-soft hover:border-[#D19A2A] hover:bg-[#FADFAE]/60 hover:text-[#9A6A1F]"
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
              <button type="submit" className="h-10 rounded-xl px-3 text-sm font-bold text-ink-soft hover:text-rose-ink">
                Kaldır
              </button>
            </form>
          </div>
        </li>
      ))}
    </ul>
  );
}
