import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { PageShell } from "@/components/page-shell";
import { PosterCard } from "@/components/poster-card";
import { hrefWith, readFilters } from "@/lib/archive-build";
import { getMoods } from "@/lib/data/moods";
import { monthLong } from "@/lib/dates";
import { shortDate } from "@/lib/format";
import { getMood, type MoodKey } from "@/lib/moods";
import { defaultMood, type MoodSummary } from "@/lib/moods-build";
import { logError } from "@/lib/log";

export const metadata: Metadata = { title: "Duygular · watch-log" };

export default function MoodsPage({ searchParams }: PageProps<"/moods">) {
  return (
    <PageShell>
      <Suspense fallback={<p className="font-hand text-2xl text-ink-soft">duygular açılıyor…</p>}>
        <Moods searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

async function Moods({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;

  let summaries: MoodSummary[];
  try {
    summaries = await getMoods();
  } catch (error) {
    logError("moods", error);
    return <p className="font-hand text-2xl text-rose-ink">Duygular şu an açılamadı, biraz sonra tekrar dene.</p>;
  }

  const requested = typeof query.mood === "string" ? getMood(query.mood)?.key : undefined;
  const selected: MoodKey = requested ?? defaultMood(summaries);
  const summary = summaries.find((s) => s.key === selected)!;

  return (
    <>
      <div>
        <p className="font-hand text-2xl text-ink-soft">duygular</p>
        <h1 className="font-serif text-4xl tracking-tight">Bende ne bıraktılar?</h1>
      </div>

      {/* Seven cards; the chosen one opens its page right underneath */}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {summaries.map((s) => (
          <li key={s.key}>
            <MoodCard summary={s} active={s.key === selected} />
          </li>
        ))}
      </ul>

      <MoodPanel summary={summary} />
    </>
  );
}

function MoodCard({ summary: s, active }: { summary: MoodSummary; active: boolean }) {
  const mood = getMood(s.key)!;
  const empty = s.entryCount === 0;
  return (
    <Link
      href={`/moods?mood=${s.key}`}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={`relative flex h-full min-h-36 flex-col justify-between overflow-hidden rounded-2xl p-4 transition-transform hover:-translate-y-0.5 ${
        empty ? "opacity-55" : ""
      }`}
      style={{
        background: mood.bg,
        color: mood.fg,
        outline: active ? `2.5px solid ${mood.fg}` : undefined,
        outlineOffset: 3,
      }}
    >
      <div className="relative z-10 max-w-[62%] sm:max-w-[65%]">
        <p className="font-serif text-2xl">{mood.label}</p>
        <p className="mt-0.5 text-xs leading-snug">{mood.meaning}</p>
      </div>
      <p className="relative z-10 mt-3 text-xs font-bold">
        {/* "2 yapım · 3 kez": a title can leave the same mood more than once */}
        {empty
          ? "henüz yok"
          : `${s.titleCount} yapım${s.entryCount !== s.titleCount ? ` · ${s.entryCount} kez` : ""}`}
      </p>

      {/* Up to three posters (two on phones), fanned out in the top corner */}
      <div aria-hidden className="absolute right-3 top-3 flex">
        {s.titles.slice(0, 3).map((t, i) =>
          t.posterPath ? (
            <Image
              key={t.id}
              src={`https://image.tmdb.org/t/p/w92${t.posterPath}`}
              alt=""
              width={40}
              height={60}
              unoptimized
              className={`-ml-3 h-auto w-[30px] rounded-[3px] border-2 border-paper object-cover first:ml-0 sm:-ml-4 sm:w-10 ${
                i === 2 ? "hidden sm:block" : ""
              }`}
              style={{ transform: `rotate(${[-8, 4, 12][i]}deg)` }}
            />
          ) : null,
        )}
      </div>
    </Link>
  );
}

function MoodPanel({ summary: s }: { summary: MoodSummary }) {
  const mood = getMood(s.key)!;
  const archiveHref = hrefWith(readFilters({}), { mood: s.key });

  return (
    <section
      aria-live="polite"
      className="relative rounded-2xl border border-line bg-paper px-5 py-7 sm:px-8"
    >
      <span aria-hidden className="washi -top-2.5 left-10 w-28 -rotate-3" style={{ background: mood.bg }} />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-3xl" style={{ color: mood.fg }}>
            {mood.label}
          </h2>
          <p className="font-hand text-2xl text-ink-soft">{mood.meaning}</p>
        </div>
        {s.entryCount > 0 && (
          <dl className="flex flex-wrap gap-2 text-sm">
            {s.topMonth && (
              <div className="rounded-xl bg-desk px-3 py-2">
                <dt className="text-xs text-ink-soft">En çok hissettiğin ay</dt>
                <dd className="font-bold first-letter:uppercase">
                  {monthLong(`${s.topMonth}-01`)} {s.topMonth.slice(0, 4)}
                </dd>
              </div>
            )}
            {s.topGenre && (
              <div className="rounded-xl bg-desk px-3 py-2">
                <dt className="text-xs text-ink-soft">En sık türde</dt>
                <dd className="font-bold">{s.topGenre}</dd>
              </div>
            )}
          </dl>
        )}
      </div>

      {s.entryCount === 0 ? (
        <p className="font-hand text-2xl text-ink-soft">henüz hiçbir şey bu duyguyu bırakmadı</p>
      ) : (
        <div className="flex flex-col gap-8">
          <ul className="grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-6">
            {s.titles.map((t) => (
              <li key={t.id}>
                <PosterCard id={t.id} title={t.title} posterPath={t.posterPath}>
                  <p className="mt-2 line-clamp-2 text-sm font-bold leading-snug">{t.title}</p>
                  <p className="text-xs text-ink-soft">
                    {t.type === "tv"
                      ? `${t.count} / ${t.total} sezon`
                      : t.count > 1
                        ? `${t.count} izleyişte`
                        : t.year ?? "film"}
                  </p>
                </PosterCard>
              </li>
            ))}
          </ul>

          {s.notes.length > 0 && (
            <div>
              <h3 className="mb-2 font-serif text-xl">Bu duyguyla yazdıklarım</h3>
              <ul className="flex flex-col divide-y divide-line">
                {s.notes.map((n) => (
                  <li key={n.id} className="flex flex-wrap items-baseline gap-x-4 py-2">
                    <span className="font-hand text-2xl" style={{ color: mood.fg }}>
                      {n.note}
                    </span>
                    <Link href={`/titles/${n.titleId}`} className="text-sm text-ink-soft hover:text-ink">
                      {n.label} · {shortDate(n.date)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Link href={archiveHref} className="text-sm font-bold" style={{ color: mood.fg }}>
            Arşivde bu duyguyla süz →
          </Link>
        </div>
      )}
    </section>
  );
}
