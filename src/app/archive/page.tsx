import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { PageShell } from "@/components/page-shell";
import { Stars } from "@/components/stars";
import { getArchive, type ArchiveItem } from "@/lib/data/archive";
import { getMood, MOODS } from "@/lib/moods";
import { FilterSelect } from "./filter-select";

export const metadata: Metadata = { title: "Arşiv · watch-log" };

type Filters = { type: "all" | "movie" | "tv"; mood: string | null; year: number | null; sort: "recent" | "rating" | "title" };

function readFilters(query: Record<string, string | string[] | undefined>): Filters {
  const one = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : null);
  const type = one("type");
  const sort = one("sort");
  const year = Number(one("year"));
  const mood = one("mood");
  return {
    type: type === "movie" || type === "tv" ? type : "all",
    mood: mood && getMood(mood) ? mood : null,
    year: Number.isInteger(year) && year > 1900 ? year : null,
    sort: sort === "rating" || sort === "title" ? sort : "recent",
  };
}

/** Link to the archive with one filter changed; defaults are left out of the URL */
function hrefWith(filters: Filters, change: Partial<Filters>): string {
  const next = { ...filters, ...change };
  const params = new URLSearchParams();
  if (next.type !== "all") params.set("type", next.type);
  if (next.mood) params.set("mood", next.mood);
  if (next.year) params.set("year", String(next.year));
  if (next.sort !== "recent") params.set("sort", next.sort);
  const qs = params.toString();
  return qs ? `/archive?${qs}` : "/archive";
}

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
    console.error(error);
    return <p className="font-hand text-2xl text-rose-ink">Arşiv şu an açılamadı, biraz sonra tekrar dene.</p>;
  }

  const years = [...new Set(all.flatMap((i) => i.watchedYears))].sort((a, b) => b - a);
  const items = all
    .filter((i) => filters.type === "all" || i.type === filters.type)
    .filter((i) => !filters.mood || i.moods.some((m) => m === filters.mood))
    .filter((i) => !filters.year || i.watchedYears.includes(filters.year))
    .sort((a, b) =>
      filters.sort === "title"
        ? a.title.localeCompare(b.title, "tr")
        : filters.sort === "rating"
          ? (b.rating ?? 0) - (a.rating ?? 0) || b.lastActivity.localeCompare(a.lastActivity)
          : b.lastActivity.localeCompare(a.lastActivity),
    );

  const films = items.filter((i) => i.type === "movie").length;
  const filtered = filters.type !== "all" || filters.mood || filters.year;

  return (
    <section className="paper-dots relative rounded-2xl border border-line px-5 pb-8 pt-8 sm:px-8">
      <span aria-hidden className="washi -top-2.5 left-10 w-28 -rotate-3 bg-[#CDE8D5]" />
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
        {/* Type: one pill with three segments */}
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
                className={`rounded-full px-4 py-1.5 text-[13px] font-bold ${
                  active ? "bg-ink text-paper" : "text-ink hover:text-ink-soft"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </div>

        {/* Moods: color dots; the chosen one gets a ring and its name */}
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Duygu">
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
                className="flex h-7 w-7 items-center justify-center rounded-full"
              >
                <span
                  className="block h-[18px] w-[18px] rounded-full transition-transform hover:scale-110"
                  style={{
                    background: m.bg,
                    outline: active ? `2px solid ${m.fg}` : undefined,
                    outlineOffset: 2,
                  }}
                />
              </Link>
            );
          })}
          {filters.mood && (
            <span className="ml-1 text-[13px] font-bold" style={{ color: getMood(filters.mood)?.fg }}>
              {getMood(filters.mood)?.label}
            </span>
          )}
        </div>

        {/* Year and sort: dropdowns on the right */}
        <div className="ml-auto flex items-center gap-1.5">
          {filtered && (
            <Link
              href={hrefWith(filters, { type: "all", mood: null, year: null })}
              scroll={false}
              className="flex h-9 items-center gap-1 rounded-xl px-2 text-[13px] font-bold text-rose-ink hover:underline"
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
  const mood = getMood(item.topMood);
  return (
    <Link href={`/titles/${item.id}`} className="group block">
      <div className="relative overflow-hidden rounded-md border border-line bg-desk transition-transform group-hover:-translate-y-0.5 group-hover:-rotate-1">
        {item.posterPath ? (
          <Image
            src={`https://image.tmdb.org/t/p/w342${item.posterPath}`}
            alt={`${item.title} afişi`}
            width={342}
            height={513}
            unoptimized
            className="aspect-[2/3] h-auto w-full object-cover"
          />
        ) : (
          <div aria-hidden className="aspect-[2/3] w-full" />
        )}
        {mood && (
          <span
            title={`en çok ${mood.label}`}
            className="absolute inset-x-0 bottom-0 h-2"
            style={{ background: mood.bg }}
          />
        )}
      </div>
      <p className="mt-2 line-clamp-2 text-sm font-bold leading-snug">{item.title}</p>
      <p className="text-xs text-ink-soft">
        {item.type === "movie" ? "Film" : "Dizi"}
        {item.year ? ` · ${item.year}` : ""}
      </p>
      {item.rating && (
        <div className="mt-1">
          <Stars rating={item.rating} />
        </div>
      )}
    </Link>
  );
}
