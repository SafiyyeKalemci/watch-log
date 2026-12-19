import type { SummaryTotals as Totals } from "@/lib/summary-build";

/** Films and series side by side, with the total time on the right */
export function SummaryTotals({ totals: t }: { totals: Totals }) {
  const cards = [
    {
      label: "Film",
      value: t.films,
      detail: [t.cinema > 0 ? `${t.cinema} kez sinemada` : null, `${t.filmHours} saat`],
    },
    {
      label: "Dizi",
      value: t.series,
      detail: [`${t.seasons} sezon`, `${t.episodes} bölüm`, `${t.seriesHours} saat`],
    },
    { label: "Toplam", value: `~${t.hours} sa`, detail: [`${t.days} gün izleme`] },
  ];

  return (
    // Phones: Film and Dizi side by side, Toplam as a thin row under them
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_0.75fr]">
      {cards.map((c) => {
        const isTotal = c.label === "Toplam";
        return (
          <div
            key={c.label}
            className={`rounded-xl bg-desk px-4 py-3 ${
              isTotal ? "col-span-2 flex flex-wrap items-baseline gap-x-3 sm:col-span-1 sm:block" : ""
            }`}
          >
            <dt className="text-xs text-ink-soft">{c.label}</dt>
            <dd className={`font-serif ${isTotal ? "text-2xl sm:text-3xl" : "text-3xl"}`}>{c.value}</dd>
            <dd className="text-sm text-ink-soft">{c.detail.filter(Boolean).join(" · ")}</dd>
          </div>
        );
      })}
    </dl>
  );
}
