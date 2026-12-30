import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Heatmap } from "@/components/heatmap";
import { MoodChip } from "@/components/mood-chip";
import { NotebookCard } from "@/components/notebook-card";
import { NotePreview } from "@/components/note-preview";
import { PageShell } from "@/components/page-shell";
import { Poster } from "@/components/poster";
import { Stars } from "@/components/stars";
import { Ticket } from "@/components/ticket";
import { getJournal, type Journal, type JournalItem } from "@/lib/data/journal";
import { longDate } from "@/lib/dates";
import { shortDate } from "@/lib/format";
import { hasMore } from "@/lib/journal-build";
import { getMood } from "@/lib/moods";
import { seasonsLabel } from "@/lib/seasons";
import { logError } from "@/lib/log";

export default function HomePage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="font-hand text-2xl text-ink-soft">defter açılıyor…</p>}>
        <JournalView />
      </Suspense>
    </PageShell>
  );
}

async function JournalView() {
  // Read at request time (not at build time); the data itself is cached
  await connection();

  let journal: Journal;
  try {
    journal = await getJournal();
  } catch (error) {
    logError("home", error);
    return <p className="font-hand text-2xl text-rose-ink">Defter şu an açılamadı, biraz sonra tekrar dene.</p>;
  }

  const { stats } = journal;

  return (
    <>
      <section className="paper-dots relative rounded-2xl border border-line px-6 pb-6 pt-8 sm:px-8">
        <span aria-hidden className="washi -top-2.5 left-10 w-28 -rotate-3 bg-[#EFA7B9]" />
        <span aria-hidden className="washi -top-2 right-14 w-24 rotate-[4deg] bg-[#A9D8B6]" />
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-hand text-2xl text-ink-soft">{longDate(journal.today)}</p>
            <h1 className="font-serif text-3xl tracking-tight sm:text-4xl">Son bir yıl nasıl hissettirdi?</h1>
          </div>
          <p className="text-sm text-ink-soft">
            {stats.days} gün izleme · {stats.films} film · {stats.series} dizi, {stats.seasons} sezon
            {stats.episodes > 0 ? ` (${stats.episodes} bölüm)` : ""} · yaklaşık {stats.hours} saat
          </p>
        </div>
        <Heatmap weeks={journal.heatmap} initialDay={journal.selectedDay} />
      </section>

      <div className="flex flex-wrap items-start gap-7">
        <section className="relative min-w-0 flex-[999_1_520px] rounded-2xl border border-line bg-paper px-6 py-7 sm:px-8">
          <span aria-hidden className="washi -top-2.5 left-1/2 w-24 rotate-2 bg-[#BFA9E6]" />
          <h2 className="mb-3 font-serif text-2xl">Son 7 gün</h2>
          {journal.recent.length === 0 ? (
            <p className="font-hand text-2xl text-ink-soft">bu hafta defter sessiz</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {journal.recent.map((e) => (
                <li key={e.id}>
                  <Link
                    href={`/titles/${e.title_id}`}
                    className="block transition-transform hover:-translate-y-0.5"
                  >
                    {e.at_cinema ? (
                      <Ticket entry={e} />
                    ) : (
                      <NotebookCard mood={e.mood}>
                        <EntryRow entry={e} />
                      </NotebookCard>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/archive" className="mt-4 inline-block text-sm font-bold text-rose-ink">
            Tüm defteri gör →
          </Link>
        </section>

        {/* A narrow column beside the journal; on tablets it sits below it, its two cards side by side */}
        <aside className="@container min-w-0 flex-[1_1_300px]">
          <div className="grid items-start gap-5 @min-[560px]:grid-cols-2">
            <MonthPage month={journal.month} />
            {journal.watching.length > 0 && <Watching shows={journal.watching} />}
          </div>
        </aside>
      </div>
    </>
  );
}

/** One line of the journal with a date stamp in the entry's mood color */
function EntryRow({ entry: e }: { entry: JournalItem }) {
  const mood = getMood(e.mood);
  const [, , day] = e.watched_at.split("-");
  const month = new Intl.DateTimeFormat("tr-TR", { month: "short", timeZone: "UTC" })
    .format(new Date(`${e.watched_at}T00:00:00Z`))
    .toLocaleUpperCase("tr-TR");

  return (
    <div className="flex items-center gap-4 p-1">
      <span
        aria-hidden
        className="flex h-11 w-11 shrink-0 -rotate-6 flex-col items-center justify-center rounded-full border-2 text-xs font-bold leading-none"
        style={{ borderColor: mood?.fg ?? "#B9AE9C", color: mood?.fg ?? "#625C6E" }}
      >
        {Number(day)}
        <span className="text-[10px] font-semibold">{month}</span>
      </span>
      <Poster path={e.titles.poster_path} title={e.titles.title} width={40} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-3">
          <span className="text-lg font-bold">{e.titles.title}</span>
          {e.kind === "season" ? (
            <span className="text-sm text-ink-soft">{seasonsLabel(e.seasons)} bitti</span>
          ) : (
            e.rating && <Stars rating={e.rating} />
          )}
          {/* Phones: the mood goes under the title instead of squeezing it */}
          <MoodChip mood={e.mood} className="sm:hidden" />
        </p>
        <NotePreview note={e.note} more={hasMore(e)} color={mood?.fg ?? "#625C6E"} />
      </div>
      <MoodChip mood={e.mood} className="hidden shrink-0 sm:inline" />
    </div>
  );
}

function MonthPage({ month }: { month: Journal["month"] }) {
  const total = month.moods.reduce((sum, m) => sum + m.count, 0);
  const top = month.moods[0];

  return (
    <section className="relative rounded-2xl border border-line bg-paper px-6 pb-5 pt-6">
      <span aria-hidden className="washi -top-2 right-8 w-20 rotate-[-4deg] bg-[#F6CB7E]" />
      <h2 className="font-serif text-2xl first-letter:uppercase">
        <Link href={`/summaries/${month.key}`} className="hover:text-rose-ink">
          {month.name} sayfası <span aria-hidden className="text-lg text-ink-soft">→</span>
        </Link>
      </h2>
      {top ? (
        <p className="font-hand text-xl" style={{ color: top.fg }}>
          bu ay en çok: {top.label}
        </p>
      ) : (
        <p className="font-hand text-xl text-ink-soft">bu ay henüz duygu yok</p>
      )}

      <dl className="my-4 grid grid-cols-3 gap-2.5">
        {[
          ["Film", month.films],
          ["Dizi", month.series],
          ["Sezon", month.seasons],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-desk px-3 py-2.5">
            <dt className="text-xs text-ink-soft">{label}</dt>
            <dd className="font-serif text-2xl">{value}</dd>
          </div>
        ))}
      </dl>

      {total > 0 && (
        <>
          <p className="mb-1.5 text-xs text-ink-soft">Duygu dağılımı</p>
          <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-full">
            {month.moods.map((m) => (
              <span key={m.key} title={`${m.label} ${m.count}`} style={{ flex: m.count, background: m.bg }} />
            ))}
          </div>
          <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-soft">
            {month.moods.map((m) => (
              <span key={m.key}>
                {m.label} {m.count}
              </span>
            ))}
          </p>
        </>
      )}
    </section>
  );
}

function Watching({ shows }: { shows: Journal["watching"] }) {
  return (
    <section className="rounded-2xl border border-line bg-paper px-6 py-5">
      <h2 className="mb-3 font-serif text-xl">Şu sıralar</h2>
      <ul className="flex flex-col gap-4">
        {shows.slice(0, 3).map((s) => (
          <li key={s.titleId}>
            <Link href={`/titles/${s.titleId}`} className="flex items-center gap-3">
              <Poster path={s.posterPath} title={s.title} width={48} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{s.title}</span>
                {s.newSeason ? (
                  // A season came out since I last watched it
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-soft">
                    <span className="rounded-full bg-[#D19A2A] px-2 py-0.5 font-bold text-[#FFFDF8]">yeni sezon</span>
                    {s.newSeason.number}. sezon çıktı · {shortDate(s.newSeason.airDate)}
                  </span>
                ) : (
                  <span className="block text-xs text-ink-soft">
                    {s.currentSeason ? `${s.currentSeason}. sezonda · ` : ""}
                    {s.finishedSeasons.length}
                    {s.seasons ? ` / ${s.seasons.length}` : ""} sezon bitti
                  </span>
                )}
                {s.seasons?.length ? (
                  <span aria-hidden className="mt-1.5 block h-2 overflow-hidden rounded-full bg-line">
                    <span
                      className="block h-full rounded-full bg-[#7FA7D3]"
                      style={{ width: `${Math.min(100, (s.finishedSeasons.length / s.seasons.length) * 100)}%` }}
                    />
                  </span>
                ) : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
