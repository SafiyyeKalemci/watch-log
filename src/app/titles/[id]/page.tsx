import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MoodChip } from "@/components/mood-chip";
import { PageShell } from "@/components/page-shell";
import { Stars } from "@/components/stars";
import { NotebookCard } from "@/components/notebook-card";
import { Ticket } from "@/components/ticket";
import { TitlePoster } from "@/components/title-poster";
import { getTitlePage, type TitleEntry, type TitlePageData } from "@/lib/data/title";
import { longDate } from "@/lib/dates";
import { shortDate } from "@/lib/format";
import { getMood, MOODS } from "@/lib/moods";
import { statusLabel } from "@/lib/show-status";
import { groupSeasonEntries, seasonsLabel, seasonStates, type Season } from "@/lib/seasons";
import { AIR_STATUS_LABELS, type UpcomingSeason } from "@/lib/series-status";
import { logError } from "@/lib/log";

export const metadata: Metadata = { title: "Yapım · watch-log" };

export default function TitlePage({ params }: PageProps<"/titles/[id]">) {
  return (
    <PageShell>
      <Suspense fallback={<p className="font-hand text-2xl text-ink-soft">sayfa açılıyor…</p>}>
        <TitleView params={params} />
      </Suspense>
    </PageShell>
  );
}

async function TitleView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const titleId = Number(id);
  if (!Number.isInteger(titleId) || titleId <= 0) notFound();

  let page: TitlePageData | null;
  try {
    page = await getTitlePage(titleId);
  } catch (error) {
    logError("title-page", error);
    return <p className="font-hand text-2xl text-rose-ink">Bu sayfa şu an açılamadı, biraz sonra tekrar dene.</p>;
  }
  if (!page) notFound();

  const isTv = page.type === "tv";
  // Seasons finished together share their notes: show them once
  const notes = groupSeasonEntries(
    page.entries.filter((e) => e.note || e.long_note).map((e) => ({ ...e, title_id: page.id })),
  );

  return (
    <>
      <Hero page={page} />

      <div className="flex flex-wrap items-start gap-7">
        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-7">
          {isTv ? (
            <Seasons
              seasons={page.details?.seasons ?? []}
              entries={page.entries}
              current={page.show?.status === "completed" ? null : (page.show?.current_season ?? null)}
              newSeason={page.newSeason?.number ?? null}
              upcoming={page.details?.upcomingSeason ?? null}
            />
          ) : (
            <FilmHistory page={page} />
          )}

          {notes.length > 0 && (
            <section className="rounded-2xl border border-line bg-paper px-6 py-6 sm:px-8">
              <h2 className="mb-2 font-serif text-2xl">Notlarım</h2>
              <ul className="flex flex-col divide-y divide-line">
                {notes.map((e) => {
                  const mood = getMood(e.mood);
                  return (
                    <li key={e.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:gap-4">
                      <span className="shrink-0 text-sm font-bold sm:w-32" style={{ color: mood?.fg ?? "#625C6E" }}>
                        {e.kind === "season" ? `${seasonsLabel(e.seasons)} · ` : ""}
                        {shortDate(e.watched_at)}
                      </span>
                      <div className="min-w-0 flex-1">
                        {e.note && (
                          <p className="font-hand text-2xl" style={{ color: mood?.fg ?? "#625C6E" }}>
                            {e.note}
                          </p>
                        )}
                        {/* The long note, in full: keeps the line breaks it was written with */}
                        {e.long_note && (
                          <p className="mt-2 whitespace-pre-line font-serif text-[17px] leading-relaxed">{e.long_note}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-5">
          <MoodSummary entries={page.entries} isTv={isTv} />
          {page.credits && page.credits.cast.length > 0 && <Cast credits={page.credits} />}
        </aside>
      </div>

      <p className="text-xs text-ink-soft">Yapım bilgileri ve görseller TMDB&apos;den alınmıştır.</p>
    </>
  );
}

function Hero({ page }: { page: TitlePageData }) {
  const isTv = page.type === "tv";
  const d = page.details;
  const latestRating = page.entries.find((e) => e.rating)?.rating ?? null;
  const finishedSeasons = new Set(page.entries.filter((e) => e.kind === "season").map((e) => e.season)).size;
  const current = page.show?.status === "watching" ? page.show.current_season : null;
  const firstDated = [...page.entries].reverse().find((e) => e.watched_at)?.watched_at ?? null;
  const makers = isTv ? d?.createdBy ?? [] : page.credits?.directors ?? [];

  // The series' own life on TMDB: still airing (and when the next season comes), ended, canceled
  const upcoming = d?.upcomingSeason ?? null;
  const airFact =
    isTv && d?.airStatus
      ? {
          label: "Yayın",
          value: (
            <>
              {AIR_STATUS_LABELS[d.airStatus]}
              {(upcoming || d.airStatus === "ended") && (
                <span className="block text-xs font-normal text-ink-soft">
                  {upcoming
                    ? `${upcoming.number}. sezon · ${upcoming.airDate ? shortDate(upcoming.airDate) : "yakında"}`
                    : `${d.seasons.length} sezon`}
                </span>
              )}
            </>
          ),
        }
      : null;

  const facts: { label: string; value: React.ReactNode }[] = isTv
    ? [
        ...(airFact ? [airFact] : []),
        {
          label: "Durum",
          value: page.show ? `${statusLabel(page.show.status)}${current ? ` · ${current}. sezon` : ""}` : "—",
        },
        { label: "İlerleme", value: `${finishedSeasons}${d ? ` / ${d.seasons.length}` : ""} sezon` },
        { label: "Başladım", value: page.show?.started_at ? shortDate(page.show.started_at) : "—" },
        {
          label: "Genel puan",
          value: page.show?.rating ? <Stars rating={page.show.rating} /> : "dizi bitince",
        },
      ]
    : [
        { label: "Puanım", value: latestRating ? <Stars rating={latestRating} /> : "puansız" },
        { label: "İzleme", value: `${page.entries.length} kez` },
        { label: "İlk izleyiş", value: firstDated ? shortDate(firstDated) : "tarih yok" },
      ];

  const backdrop = d?.backdropPath ?? null;

  // With a still, the title sits halfway down it, where it has faded enough to read on
  const lowered = backdrop ? "sm:pt-20" : "";

  return (
    <section className="paper-dots relative rounded-2xl border border-line">
      <span aria-hidden className="washi z-[2] -top-2.5 left-14 w-28 -rotate-3 bg-[#9EC3EA]" />
      {/* A wide still behind the top: its upper third (where faces usually are), fading into the paper */}
      {backdrop && (
        // Fades out rather than under a paper-colored veil, so the dots show through and there's no edge
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 h-[190px] overflow-hidden rounded-t-2xl [mask-image:linear-gradient(to_bottom,black_35%,rgb(0_0_0/0.3)_66%,transparent_96%)] sm:h-[320px]"
        >
          {/* 80px taller than the strip, sticking out above it; drifts down as the page scrolls (parallax) */}
          <Image
            src={`https://image.tmdb.org/t/p/w1280${backdrop}`}
            alt=""
            width={1280}
            height={720}
            unoptimized
            loading="eager"
            fetchPriority="high"
            className="backdrop-drift absolute inset-x-0 -top-20 h-[calc(100%+80px)] w-full object-cover object-[50%_25%]"
          />
        </div>
      )}
      {/*
       * Phones: one column. Tablets: poster | title and overview, facts under them.
       * Wide screens: poster | title and overview | facts in their own column.
       */}
      <div
        className={`relative grid gap-x-8 gap-y-5 p-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:p-8 lg:grid-cols-[auto_minmax(0,1fr)_136px] ${
          backdrop ? "pt-[118px] sm:pt-20" : ""
        }`}
      >
        {/* Smaller on phones, so the title is visible without scrolling */}
        <div className="justify-self-center sm:row-span-2 sm:justify-self-start lg:row-span-1">
          <TitlePoster
            title={page.title}
            posterPath={page.posterPath}
            trailerKey={d?.trailerKey ?? null}
            imdbId={d?.imdbId ?? null}
          />
        </div>

        <div className={`flex min-w-0 flex-col gap-4 ${lowered}`}>
          {/* A soft paper-colored halo keeps the title readable over dark stills */}
          <div className={backdrop ? "[text-shadow:0_0_3px_var(--color-paper),0_0_12px_var(--color-paper)]" : ""}>
            {d?.logo ? (
              <h1>
                <span className="sr-only">{page.title}</span>
                {/* The English logo in its own colors; a thin dark outline keeps light logos visible on light stills */}
                <Image
                  src={`https://image.tmdb.org/t/p/${d.logo.path.endsWith(".svg") ? "original" : "w500"}${d.logo.path}`}
                  alt=""
                  aria-hidden
                  width={500}
                  height={Math.round(500 / d.logo.aspectRatio)}
                  unoptimized
                  loading="eager"
                  className="block h-auto max-h-20 w-auto max-w-[min(100%,380px)] object-contain object-left [filter:drop-shadow(0_0_1px_rgb(62_58_79/0.85))_drop-shadow(0_0_1px_rgb(62_58_79/0.85))] sm:max-h-24 sm:max-w-[min(100%,440px)]"
                />
              </h1>
            ) : (
              <h1 className="font-serif text-4xl leading-tight tracking-tight sm:text-5xl">{page.title}</h1>
            )}
            {/* Original title, then what it is: "フールナイト · Dizi · 2026 · 25 dk / bölüm" */}
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-ink-soft">
              {page.originalTitle && page.originalTitle !== page.title && (
                <span className="text-lg">{page.originalTitle} ·</span>
              )}
              <span className="text-sm font-semibold">
                {isTv ? "Dizi" : "Film"}
                {page.year ? ` · ${page.year}` : ""}
                {page.runtime ? ` · ${page.runtime} dk${isTv ? " / bölüm" : ""}` : ""}
              </span>
            </p>
          </div>

          {page.genres.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {page.genres.map((g) => (
                <span key={g} className="rounded-full bg-desk px-3 py-1 text-[13px] font-semibold">
                  {g}
                </span>
              ))}
            </div>
          )}

          {d?.overview && <p className="max-w-2xl leading-relaxed">{d.overview}</p>}

          {makers.length > 0 && (
            <p className="text-sm text-ink-soft">
              {isTv ? "Yaratıcı" : "Yönetmen"}: {makers.join(", ")}
            </p>
          )}
        </div>

        <dl className={`flex flex-wrap content-start gap-3 lg:flex-col lg:gap-2 ${backdrop ? "lg:pt-20" : ""}`}>
          {facts.map((f) => (
            // Slimmer in the side column on wide screens
            <div key={f.label} className="rounded-xl border border-line bg-card px-4 py-2.5 lg:px-3 lg:py-1.5">
              <dt className="text-xs text-ink-soft lg:text-[11px]">{f.label}</dt>
              <dd className="font-bold lg:text-sm">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** Every season as a box, colored by the mood it left; the one I'm on is dashed */
function Seasons({
  seasons,
  entries,
  current,
  newSeason,
  upcoming,
}: {
  seasons: Season[];
  entries: TitleEntry[];
  current: number | null;
  /** Out since I last watched: framed in gold, with a "yeni" tag */
  newSeason: number | null;
  /** Announced but not out yet: a dashed box at the end */
  upcoming: UpcomingSeason | null;
}) {
  // Entries are newest first, so the first one seen is the latest finish
  const finished = new Map<number, TitleEntry>();
  for (const e of entries) if (e.kind === "season" && e.season && !finished.has(e.season)) finished.set(e.season, e);

  return (
    <section className="rounded-2xl border border-line bg-paper px-6 py-6 sm:px-8">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-2xl">Sezonlarım</h2>
        <span className="text-sm text-ink-soft">her kutu bir sezon · rengi bıraktığı duygu</span>
      </div>
      {seasons.length === 0 ? (
        <p className="text-ink-soft">Sezon bilgisi şu an alınamadı.</p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-3">
          {seasonStates(seasons, [...finished.keys()], current).map((s) => {
            const e = finished.get(s.number);
            const mood = getMood(e?.mood);
            const isNew = s.state === "todo" && s.number === newSeason;
            const label = isNew
              ? `${s.number}. sezon · yeni çıktı${s.airDate ? ` (${shortDate(s.airDate)})` : ""}`
              : s.state === "done"
                ? `${s.number}. sezon · ${e?.watched_at ? `${shortDate(e.watched_at)} bitti` : "bitti"}${mood ? ` · ${mood.label}` : ""}${e?.note ? ` · ${e.note}` : ""}`
                : s.state === "current"
                  ? `${s.number}. sezon · şu an izliyorum`
                  : `${s.number}. sezon · izlenmedi`;
            return (
              <li
                key={s.number}
                title={label}
                aria-label={label}
                className="relative flex h-20 flex-col justify-between rounded-xl px-3 py-2"
                style={
                  isNew
                    ? { border: "2px solid #D19A2A", background: "#FFF6E2", color: "#6E4C12" }
                    : s.state === "done"
                    ? { background: mood?.bg ?? "#D9CFBE", color: mood?.fg ?? "#3E3A4F" }
                    : s.state === "current"
                      ? { border: "2px dashed #3E3A4F", color: "#3E3A4F" }
                      : { border: "1.5px dashed #D9CFBE", color: "#8C8696" }
                }
              >
                <span className="font-serif text-lg leading-none">{s.number}. sezon</span>
                <span className="text-[11px] font-semibold">
                  {s.episodeCount} bölüm
                  {s.state === "done" && e?.watched_at ? ` · ${shortDate(e.watched_at)}` : ""}
                  {s.state === "current" ? " · izliyorum" : ""}
                </span>
                {isNew && (
                  <span
                    aria-hidden
                    className="absolute -top-2.5 right-2 rounded-full bg-[#D19A2A] px-2 py-0.5 text-[11px] font-bold text-[#FFFDF8]"
                  >
                    yeni
                  </span>
                )}
              </li>
            );
          })}
          {upcoming && (
            <li
              aria-label={`${upcoming.number}. sezon · yakında${upcoming.airDate ? `, ${shortDate(upcoming.airDate)}` : ""}`}
              className="flex h-20 flex-col justify-between rounded-xl px-3 py-2"
              style={{ border: "1.5px dashed #D9CFBE", color: "#8C8696" }}
            >
              <span className="font-serif text-lg leading-none">{upcoming.number}. sezon</span>
              <span className="text-[11px] font-semibold">
                yakında{upcoming.airDate ? ` · ${shortDate(upcoming.airDate)}` : ""}
              </span>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

/** Every time I watched a film; cinema visits as tickets */
function FilmHistory({ page }: { page: TitlePageData }) {
  return (
    <section className="rounded-2xl border border-line bg-paper px-6 py-6 sm:px-8">
      <h2 className="mb-3 font-serif text-2xl">İzleme geçmişim</h2>
      {page.entries.length === 0 && <p className="font-hand text-2xl text-ink-soft">henüz izlenmedi</p>}
      <ul className="flex flex-col gap-3">
        {page.entries.map((e, i) => (
          <li key={e.id}>
            {e.at_cinema ? (
              <Ticket entry={{ ...e, titles: { title: page.title, poster_path: page.posterPath } }} />
            ) : (
              <NotebookCard mood={e.mood}>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1.5 pr-2">
                  <span className="font-bold">{e.watched_at ? longDate(e.watched_at) : "tarih bilinmiyor"}</span>
                  <span className="text-sm text-ink-soft">
                    {e.is_rewatch || i < page.entries.length - 1 ? "tekrar izleme" : "ilk izleyiş"}
                  </span>
                  {e.rating && <Stars rating={e.rating} />}
                  <MoodChip mood={e.mood} className="ml-auto" />
                </div>
              </NotebookCard>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function MoodSummary({ entries, isTv }: { entries: TitleEntry[]; isTv: boolean }) {
  const counts = MOODS.map((m) => ({ ...m, count: entries.filter((e) => e.mood === m.key).length }))
    .filter((m) => m.count > 0)
    .sort((a, b) => b.count - a.count);

  return (
    <section className="relative rounded-2xl border border-line bg-paper px-6 pb-5 pt-6">
      <span aria-hidden className="washi -top-2 right-8 w-20 rotate-[4deg] bg-[#EFA7B9]" />
      <h2 className="font-serif text-xl">Bu {isTv ? "dizi" : "film"} bende</h2>
      {counts.length === 0 ? (
        <p className="font-hand text-xl text-ink-soft">henüz bir duygu seçilmedi</p>
      ) : (
        <>
          <p className="mb-3 font-hand text-xl" style={{ color: counts[0].fg }}>
            en çok {counts[0].label} bıraktı
          </p>
          <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-full">
            {counts.map((m) => (
              <span key={m.key} title={`${m.label} ${m.count}`} style={{ flex: m.count, background: m.bg }} />
            ))}
          </div>
          <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-soft">
            {counts.map((m) => (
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

function Cast({ credits }: { credits: NonNullable<TitlePageData["credits"]> }) {
  return (
    <section className="rounded-2xl border border-line bg-paper px-6 py-5">
      <h2 className="mb-3 font-serif text-xl">Oyuncular</h2>
      <ul className="flex flex-col gap-3">
        {credits.cast.map((c) => (
          <li key={`${c.name}-${c.character}`} className="flex items-center gap-3">
            {c.profilePath ? (
              <Image
                src={`https://image.tmdb.org/t/p/w92${c.profilePath}`}
                alt=""
                width={40}
                height={40}
                unoptimized
                className="h-10 w-10 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span aria-hidden className="h-10 w-10 shrink-0 rounded-full bg-desk" />
            )}
            <span className="min-w-0">
              <span className="block truncate font-semibold">{c.name}</span>
              {c.character && <span className="block truncate text-xs text-ink-soft">{c.character}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
