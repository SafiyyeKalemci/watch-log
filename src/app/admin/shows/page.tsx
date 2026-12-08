import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Poster } from "@/components/poster";
import { Stars } from "@/components/stars";
import { getShows } from "@/lib/data/shows";
import { SHOW_STATUSES } from "@/lib/show-status";
import { createClient } from "@/lib/supabase/server";
import { logError } from "@/lib/log";

export const metadata: Metadata = { title: "Diziler · watch-log" };

export default function ShowsPage() {
  return (
    <section className="paper-dots relative rounded-2xl border border-line p-6 sm:p-8">
      <span aria-hidden className="washi -top-2.5 left-10 w-28 -rotate-3 bg-[#BFD7F0]" />
      <h1 className="mb-6 font-serif text-3xl">Dizilerim</h1>
      <Suspense fallback={<p className="text-ink-soft">Diziler açılıyor…</p>}>
        <ShowList />
      </Suspense>
    </section>
  );
}

async function ShowList() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login");

  let shows;
  try {
    shows = await getShows(supabase);
  } catch (error) {
    logError("shows", error);
    return <p className="font-hand text-xl text-rose-ink">Diziler yüklenemedi.</p>;
  }
  if (shows.length === 0) {
    return <p className="font-hand text-2xl text-ink-soft">bir dizinin ilk bölümünü eklediğinde burada görünecek</p>;
  }

  return (
    <div className="flex flex-col gap-8">
      {SHOW_STATUSES.map((status) => {
        const group = shows.filter((s) => s.status === status.key);
        if (group.length === 0) return null;
        return (
          <section key={status.key}>
            <h2 className="mb-2 font-hand text-2xl text-ink-soft">{status.label}</h2>
            <ul className="flex flex-col divide-y divide-line">
              {group.map((s) => (
                <li key={s.titleId}>
                  <Link
                    href={`/admin/shows/${s.titleId}`}
                    className="flex items-center gap-4 rounded-xl p-2 hover:bg-card/70"
                  >
                    <Poster path={s.posterPath} title={s.title} width={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{s.title}</span>
                      <span className="block text-sm text-ink-soft">
                        {s.watchedEpisodes}
                        {s.totalEpisodes ? ` / ${s.totalEpisodes}` : ""} bölüm
                      </span>
                    </span>
                    {s.totalEpisodes ? (
                      <span aria-hidden className="hidden h-2 w-24 overflow-hidden rounded-full bg-line sm:block">
                        <span
                          className="block h-full rounded-full bg-[#7FA7D3]"
                          style={{ width: `${Math.min(100, (s.watchedEpisodes / s.totalEpisodes) * 100)}%` }}
                        />
                      </span>
                    ) : null}
                    {s.rating && <Stars rating={s.rating} />}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
