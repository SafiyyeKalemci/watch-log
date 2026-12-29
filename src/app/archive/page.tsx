import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageShell } from "@/components/page-shell";
import { PosterCard } from "@/components/poster-card";
import { Stars } from "@/components/stars";
import { applyFilters, archiveYears, hrefWith, isFiltered, readFilters } from "@/lib/archive-build";
import { getArchive, type ArchiveItem } from "@/lib/data/archive";
import { getMood, MOODS } from "@/lib/moods";
import { statusLabel } from "@/lib/show-status";
import { FilterSelect } from "./filter-select";
import { logError } from "@/lib/log";

export const metadata: Metadata = { title: "Arşiv · watch-log" };

export default function ArchivePage({ searchParams }: PageProps<"/archive">) {
  return (
    <PageShell>
      <Suspense fallback={<p className="font-hand text-2xl text-ink-soft">arşiv açılıyor…</p>}>
        <Archive searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

async function Archive({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = readFilters(await searchParams);

  let all: ArchiveItem[];
  try {
    all = await getArchive();
  } catch (error) {
    logError("archive", error);
    return <p className="font-hand text-2xl text-rose-ink">Arşiv şu an açılamadı, biraz sonra tekrar dene.</p>;
  }

  const years = archiveYears(all);
  const items = applyFilters(all, filters);

  const films = items.filter((i) => i.type === "movie").length;
  const filtered = isFiltered(filters);

  return (
    <section className="paper-dots relative rounded-2xl border border-line px-5 pb-8 pt-8 sm:px-8">
      <span aria-hidden className="washi -top-2.5 left-10 w-28 -rotate-3 bg-[#A9D8B6]" />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-hand text-2xl text-ink-soft">arşiv</p>
          <h1 className="font-serif text-4xl tracking-tight">Bütün defter</h1>
        </div>
        <p className="text-sm text-ink-soft">
          {items.length} yapım · {films} film · {items.length - films} dizi
        </p>
      </div>

      <nav
        aria-label="Arşiv filtreleri"
        className="mb-7 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-line bg-paper px-3 py-2.5"
      >
        {/* Type: one pill with three segments; on phones "Temizle" sits beside it */}
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
          <div className="flex rounded-full bg-[#EAE2D4] p-[3px]">
            {(
              [
                ["all", "Hepsi"],
                ["movie", "Film"],
                ["tv", "Dizi"],
              ] as const
            ).map(([value, label]) => {
              const active = filters.type === value;
              return (
                <Link
                  key={value}
                  href={hrefWith(filters, { type: value })}
                  scroll={false}
                  aria-current={active ? "true" : undefined}
                  className={`rounded-full px-3 py-1.5 text-[13px] font-bold sm:px-4 ${
                    active ? "bg-ink text-paper" : "text-ink hover:text-ink-soft"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </div>
          {filtered && (
            <Link
              href={hrefWith(filters, { type: "all", mood: null, year: null })}
              scroll={false}
              className="mr-1 flex h-9 shrink-0 items-center gap-1 rounded-xl px-1.5 text-xs font-bold text-rose-ink hover:underline sm:hidden"
            >
              Temizle <span aria-hidden>✕</span>
            </Link>
          )}
        </div>

        {/* Moods: color dots; the chosen one gets a ring and its name (under the dot on phones) */}
        <div
          className={`flex flex-wrap items-center min-[400px]:gap-0.5 sm:gap-1 ${filters.mood ? "pb-3 sm:pb-0" : ""}`}
          role="group"
          aria-label="Duygu"
        >
          {MOODS.map((m) => {
            const active = filters.mood === m.key;
            return (
              <Link
                key={m.key}
                href={hrefWith(filters, { mood: active ? null : m.key })}
                scroll={false}
                title={m.label}
                aria-label={active ? `${m.label} (seçili, kaldırmak için dokun)` : m.label}
                aria-current={active ? "true" : undefined}
                className="relative flex h-8 w-8 items-center justify-center rounded-full min-[400px]:h-9 min-[400px]:w-9 sm:h-7 sm:w-7"
              >
                <span
                  className="block h-[18px] w-[18px] rounded-full transition-transform hover:scale-110"
                  style={{
                    background: m.bg,
                    outline: active ? `2px solid ${m.fg}` : undefined,
                    outlineOffset: 2,
                  }}
                />
                {active && (
                  <span
                    className="absolute top-full whitespace-nowrap text-[11px] font-bold sm:hidden"
                    style={{ color: m.fg }}
                  >
                    {m.label}
                  </span>
                )}
              </Link>
            );
          })}
          {filters.mood && (
            <span className="ml-1 hidden text-[13px] font-bold sm:inline" style={{ color: getMood(filters.mood)?.fg }}>
              {getMood(filters.mood)?.label}
            </span>
          )}
        </div>

        {/* Year and sort: dropdowns on the right; on phones, side by side at half width each */}
        <div className="grid w-full grid-cols-2 gap-2 sm:ml-auto sm:flex sm:w-auto sm:items-center sm:gap-1.5">
          {filtered && (
            <Link
              href={hrefWith(filters, { type: "all", mood: null, year: null })}
              scroll={false}
              className="hidden h-9 items-center gap-1 rounded-xl px-2 text-[13px] font-bold text-rose-ink hover:underline sm:flex"
            >
              Temizle <span aria-hidden>✕</span>
            </Link>
          )}
          {years.length > 0 && (
            <FilterSelect
              label="Yıl"
              value={filters.year ? String(filters.year) : "all"}
              options={[
                { value: "all", label: "Tüm yıllar", href: hrefWith(filters, { year: null }) },
                ...years.map((y) => ({ value: String(y), label: String(y), href: hrefWith(filters, { year: y }) })),
              ]}
            />
          )}
          <FilterSelect
            label="Sırala"
            value={filters.sort}
            options={[
              { value: "recent", label: "En son izlenen", href: hrefWith(filters, { sort: "recent" }) },
              { value: "rating", label: "Puana göre", href: hrefWith(filters, { sort: "rating" }) },
              { value: "title", label: "Ada göre", href: hrefWith(filters, { sort: "title" }) },
            ]}
          />
        </div>
      </nav>

      {items.length === 0 ? (
        <div className="py-6">
          <p className="font-hand text-2xl text-ink-soft">
            {filtered ? "bu filtrelere uyan bir şey yok" : "arşiv henüz boş"}
          </p>
          {filtered && (
            <Link href="/archive" className="mt-2 inline-block text-sm font-bold text-rose-ink">
              Filtreleri temizle
            </Link>
          )}
        </div>
      ) : (
        <ul className="grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-6">
          {items.map((item) => (
            <li key={item.id}>
              <ArchiveCard item={item} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ArchiveCard({ item }: { item: ArchiveItem }) {
  return (
    <PosterCard id={item.id} title={item.title} posterPath={item.posterPath} mood={item.topMood}>
      <p className="mt-2 line-clamp-2 text-sm font-bold leading-snug">{item.title}</p>
      <p className="text-xs text-ink-soft">
        {item.type === "movie" ? "Film" : "Dizi"}
        {item.year ? ` · ${item.year}` : ""}
      </p>
      {item.status && (
        <p className="mt-1 w-fit rounded-full bg-desk px-2 py-0.5 text-[11px] font-bold text-ink-soft">
          {statusLabel(item.status)}
          {item.currentSeason ? ` · ${item.currentSeason}. sezon` : ""}
        </p>
      )}
      {item.rating && (
        <div className="mt-1">
          <Stars rating={item.rating} />
        </div>
      )}
    </PosterCard>
  );
}
