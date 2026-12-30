import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { MonthCalendar } from "@/components/month-calendar";
import { PageShell } from "@/components/page-shell";
import { PlacesSection } from "@/components/places-section";
import { PosterCard } from "@/components/poster-card";
import { Stars } from "@/components/stars";
import { SummaryTotals } from "@/components/summary-totals";
import { SITE_TIMEZONE } from "@/lib/config";
import { monthShort, todayIn } from "@/lib/dates";
import { shortDate } from "@/lib/format";
import { getMonthSummary, getYearSummary, type MonthSummary, type YearSummary } from "@/lib/data/summaries";
import { getMood } from "@/lib/moods";
import { halfYear, monthTitle, readPeriod } from "@/lib/summary-build";
import { logError } from "@/lib/log";

export const metadata: Metadata = { title: "Özetler · watch-log" };

export default function PeriodPage({ params }: PageProps<"/summaries/[period]">) {
  return (
    <PageShell>
      <Suspense fallback={<p className="font-hand text-2xl text-ink-soft">sayfa açılıyor…</p>}>
        <PeriodView params={params} />
      </Suspense>
    </PageShell>
  );
}

async function PeriodView({ params }: { params: Promise<{ period: string }> }) {
  const { period } = await params;
  // Read at request time; the data itself is cached
  await connection();
  const today = todayIn(SITE_TIMEZONE);

  const parsed = readPeriod(period);
  if (!parsed) notFound();
  // No pages for the future
  if (parsed.kind === "month" && parsed.month > today.slice(0, 7)) notFound();
  if (parsed.kind === "year" && parsed.year > Number(today.slice(0, 4))) notFound();

  let data:
    | { kind: "month"; summary: MonthSummary; year: YearSummary }
    | { kind: "year"; summary: YearSummary };
  try {
    if (parsed.kind === "month") {
      // The year's summary colors the dots on the month bar
      const [summary, year] = await Promise.all([
        getMonthSummary(parsed.month),
        getYearSummary(Number(parsed.month.slice(0, 4))),
      ]);
      data = { kind: "month", summary, year };
    } else {
      data = { kind: "year", summary: await getYearSummary(parsed.year) };
    }
  } catch (error) {
    logError("summaries", error);
    return <p className="font-hand text-2xl text-rose-ink">Bu sayfa şu an açılamadı, biraz sonra tekrar dene.</p>;
  }

  if (data.kind === "month") {
    const { month } = data.summary;
    return (
      <>
        <Tabs active="month" month={month} year={month.slice(0, 4)} />
        <MonthView m={data.summary} year={data.year} thisMonth={today.slice(0, 7)} />
      </>
    );
  }
  const { year, soFar } = data.summary;
  return (
    <>
      <Tabs active="year" month={soFar ? today.slice(0, 7) : `${year}-12`} year={String(year)} />
      <YearView y={data.summary} />
    </>
  );
}

function Tabs({ active, month, year }: { active: "month" | "year"; month: string; year: string }) {
  const tab = (key: "month" | "year", href: string, label: string) => (
    <Link
      href={href}
      aria-current={active === key ? "page" : undefined}
      className={`rounded-full px-4 py-1.5 text-sm font-bold ${
        active === key ? "bg-ink text-paper" : "border border-line bg-card hover:border-ink-soft"
      }`}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label="Özet türü" className="flex gap-2">
      {tab("month", `/summaries/${month}`, "Aylık")}
      {tab("year", `/summaries/${year}`, "Yıllık")}
    </nav>
  );
}

/** ‹ month or year bar › with the arrows greyed out where the journal ends */
function Pager({ prev, next, children }: { prev: string | null; next: string | null; children: React.ReactNode }) {
  const arrow = (href: string | null, label: string, glyph: string) =>
    href ? (
      <Link
        href={href}
        aria-label={label}
        className="rounded-full px-2 py-1 text-2xl text-ink-soft hover:bg-card sm:px-3"
      >
        {glyph}
      </Link>
    ) : (
      <span aria-hidden className="px-2 py-1 text-2xl text-line sm:px-3">
        {glyph}
      </span>
    );
  return (
    <div className="flex items-center justify-center gap-1 sm:gap-2">
      {arrow(prev, "Önceki", "‹")}
      <div className="min-w-0">{children}</div>
      {arrow(next, "Sonraki", "›")}
    </div>
  );
}

// --- Month ------------------------------------------------------------------

/** Six months around the open one; dots in each month's most common mood */
function MonthBar({ m, year, thisMonth }: { m: MonthSummary; year: YearSummary; thisMonth: string }) {
  return (
    <nav aria-label="Aylar" className="-mx-1 overflow-x-auto px-1 pb-1">
      <ol className="mx-auto flex w-fit gap-0.5 sm:gap-1.5">
        {halfYear(m.month).map((month) => {
          const info = year.months.find((x) => x.month === month);
          const mood = getMood(info?.mood);
          const name = monthShort(`${month}-01`);
          const dot = info && info.count > 0 && (
            <span
              aria-hidden
              className="mx-auto mt-1 block h-2 w-2 rounded-full"
              style={{ background: mood?.bg ?? "#D9CFBE" }}
            />
          );
          // Six months fit on a phone: narrower boxes there
          const look = "flex w-9 flex-col items-center rounded-xl py-1.5 text-xs font-bold sm:w-14 sm:text-sm";
          if (month > thisMonth) {
            return (
              <li key={month} aria-hidden className={`${look} text-line`}>
                {name}
                <span className="mt-1 block h-2 w-2" />
              </li>
            );
          }
          return (
            <li key={month}>
              <Link
                href={`/summaries/${month}`}
                aria-current={month === m.month ? "page" : undefined}
                aria-label={`${monthTitle(month)}${info?.count ? `, ${info.count} kayıt` : ", kayıt yok"}`}
                className={`${look} ${month === m.month ? "bg-ink text-paper" : "text-ink-soft hover:bg-card"}`}
              >
                {name}
                {dot || <span className="mt-1 block h-2 w-2" />}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Every year from the first entry to this one */
function YearBar({ y }: { y: YearSummary }) {
  return (
    <nav aria-label="Yıllar" className="-mx-1 overflow-x-auto px-1 pb-1">
      <ol className="mx-auto flex w-fit gap-1.5">
        {y.years.map((year) => (
          <li key={year}>
            <Link
              href={`/summaries/${year}`}
              aria-current={year === y.year ? "page" : undefined}
              className={`block rounded-xl px-3 py-1.5 text-sm font-bold ${
                year === y.year ? "bg-ink text-paper" : "text-ink-soft hover:bg-card"
              }`}
            >
              {year}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function MonthView({ m, year, thisMonth }: { m: MonthSummary; year: YearSummary; thisMonth: string }) {
  const top = m.moods[0];
  const total = m.moods.reduce((sum, x) => sum + x.count, 0);
  const noteMood = getMood(m.note?.mood);

  return (
    <section className="paper-dots relative flex flex-col gap-7 rounded-2xl border border-line px-4 pb-7 pt-8 sm:px-8">
      <span aria-hidden className="washi -top-2.5 left-10 w-28 -rotate-3 bg-[#F6CB7E]" />
      <div className="flex flex-col gap-3">
        <Pager prev={m.prev && `/summaries/${m.prev}`} next={m.next && `/summaries/${m.next}`}>
          <MonthBar m={m} year={year} thisMonth={thisMonth} />
        </Pager>
        <div className="text-center">
          <h1 className="font-serif text-3xl tracking-tight sm:text-4xl">{m.title} sayfası</h1>
          <p className="font-hand text-xl" style={{ color: top?.fg ?? "#625C6E" }}>
            {top ? `bu ay en çok: ${top.label}` : "bu ay henüz duygu yok"}
            {m.soFar ? " · ay daha bitmedi" : ""}
          </p>
        </div>
      </div>

      <SummaryTotals totals={m.totals} />

      <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <div className="min-w-0 flex-[1_1_280px]">
          <h2 className="sr-only">Duygu dağılımı</h2>
          {total === 0 ? (
            <p className="font-hand text-xl text-ink-soft">bu ay duygu seçilmedi</p>
          ) : (
            <>
              <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-full">
                {m.moods.map((x) => (
                  <span key={x.key} title={`${x.label} ${x.count}`} style={{ flex: x.count, background: x.bg }} />
                ))}
              </div>
              <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-soft">
                {m.moods.map((x) => (
                  <span key={x.key}>
                    {x.label} {x.count}
                  </span>
                ))}
              </p>
            </>
          )}
        </div>

        {m.note && (
          <Link
            href={`/titles/${m.note.titleId}`}
            className="block min-w-0 flex-[1_1_280px] rounded-xl text-right hover:bg-card/70"
          >
            <p className="font-hand text-2xl" style={{ color: noteMood?.fg ?? "#625C6E" }}>
              &ldquo;{m.note.text}&rdquo;
            </p>
            <p className="text-xs text-ink-soft">
              {m.note.title} · {shortDate(m.note.date)}
            </p>
          </Link>
        )}
      </div>

      <div>
        <h2 className="mb-3 text-sm font-bold text-ink-soft">Bu ay bitenler</h2>
        {m.finished.length === 0 ? (
          <p className="font-hand text-xl text-ink-soft">bu ay defter sessiz</p>
        ) : (
          <ul className="grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-6">
            {m.finished.map((f) => (
              <li key={f.key}>
                <PosterCard id={f.titleId} title={f.title} posterPath={f.posterPath} mood={f.mood}>
                  <p className="mt-2 line-clamp-2 text-sm font-bold leading-snug">{f.title}</p>
                  <p className="text-xs text-ink-soft">{f.label}</p>
                </PosterCard>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h2 className="mb-2 text-sm font-bold text-ink-soft">Ayın takvimi</h2>
        <MonthCalendar days={m.days} offset={m.offset} initialDay={m.initialDay} />
      </div>

      <PlacesSection places={m.places} period="ay" />
    </section>
  );
}

// --- Year -------------------------------------------------------------------

function YearView({ y }: { y: YearSummary }) {
  const t = y.totals;

  return (
    <section className="paper-dots relative flex flex-col gap-7 rounded-2xl border border-line px-4 pb-7 pt-8 sm:px-8">
      <span aria-hidden className="washi -top-2.5 left-10 w-28 -rotate-3 bg-[#BFA9E6]" />
      <span aria-hidden className="washi -top-2 right-14 w-24 rotate-[4deg] bg-[#9EC3EA]" />
      <div className="flex flex-col gap-3">
        <Pager
          prev={y.prev !== null ? `/summaries/${y.prev}` : null}
          next={y.next !== null ? `/summaries/${y.next}` : null}
        >
          <YearBar y={y} />
        </Pager>
        <div className="text-center">
          <h1 className="font-serif text-3xl tracking-tight sm:text-4xl">{y.year} seyir defteri</h1>
          <p className="font-hand text-xl" style={{ color: y.topMood?.fg ?? "#625C6E" }}>
            {y.soFar ? "şu ana kadar" : "yılın özeti"}
            {y.topMood ? ` · yılın duygusu: ${y.topMood.label}` : ""}
          </p>
        </div>
      </div>

      <SummaryTotals totals={t} />

      <div>
        <h2 className="mb-2 text-sm font-bold text-ink-soft">Ay ay duygular</h2>
        <ol className="grid grid-cols-6 gap-2 sm:grid-cols-12">
          {y.months.map((m) => {
            const mood = getMood(m.mood);
            const label = `${m.short}: ${m.count === 0 ? "kayıt yok" : `${m.count} kayıt${mood ? `, en çok ${mood.label}` : ""}`}`;
            const square = (
              <span
                className="block h-12 rounded-md"
                style={m.count === 0 ? { border: "1.5px dashed #DCD2C0" } : { background: mood?.bg ?? "#D9CFBE" }}
              />
            );
            return (
              <li key={m.month} title={label}>
                {m.count > 0 ? (
                  <Link href={`/summaries/${m.month}`} aria-label={label} className="block hover:opacity-80">
                    {square}
                  </Link>
                ) : (
                  <span aria-label={label}>{square}</span>
                )}
                <span className="mt-1 block text-center text-xs text-ink-soft">{m.short}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl bg-desk px-4 py-3">
          <h2 className="mb-2 text-xs text-ink-soft">En yüksek puanlarım</h2>
          {y.topRated.length === 0 ? (
            <p className="text-sm text-ink-soft">bu yıl puan verilmedi</p>
          ) : (
            <ol className="flex flex-col gap-1.5">
              {y.topRated.map((r, i) => (
                <li key={r.titleId}>
                  <Link href={`/titles/${r.titleId}`} className="flex items-center gap-2 text-sm hover:text-rose-ink">
                    <span className="w-4 text-ink-soft">{i + 1}.</span>
                    <span className="min-w-0 flex-1 truncate font-semibold">{r.title}</span>
                    <Stars rating={r.rating} />
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="rounded-xl bg-desk px-4 py-3">
          <h2 className="mb-2 text-xs text-ink-soft">Bitirdiğim diziler</h2>
          {y.finishedSeries.length === 0 ? (
            <p className="text-sm text-ink-soft">bu yıl biten dizi yok</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {y.finishedSeries.map((s) => (
                <li key={s.titleId}>
                  <Link href={`/titles/${s.titleId}`} className="text-sm font-semibold hover:text-rose-ink">
                    {s.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl bg-desk px-4 py-3">
          <h2 className="mb-2 text-xs text-ink-soft">Küçük notlar</h2>
          <dl className="flex flex-col gap-1 text-sm">
            {[
              ["En yoğun ay", y.busiestMonth],
              ["En sık tür", y.topGenre],
              ["İlk kayıt", y.first ? `${shortDate(y.first.date)} · ${y.first.title}` : null],
            ].map(([label, value]) => (
              <div key={label} className="flex gap-2">
                <dt className="text-ink-soft">{label}:</dt>
                <dd className="min-w-0 truncate font-semibold first-letter:uppercase">{value ?? "—"}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <PlacesSection places={y.places} period="yıl" />

      {y.tickets.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-bold text-ink-soft">Sinema biletlerim</h2>
          <ul className="flex flex-wrap gap-3">
            {y.tickets.map((ticket) => {
              const mood = getMood(ticket.mood);
              return (
                <li key={ticket.id}>
                  <Link
                    href={`/titles/${ticket.titleId}`}
                    className="flex -rotate-1 items-center gap-3 rounded-md border border-dashed border-ink-soft/40 px-3 py-2 text-sm transition-transform hover:rotate-0"
                    style={{ background: mood?.bg ?? "#FFFDF8", color: mood?.fg ?? "#625C6E" }}
                  >
                    <span className="font-bold">{ticket.title}</span>
                    <span className="text-xs">{shortDate(ticket.date)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
