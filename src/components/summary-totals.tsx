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
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_0.75fr]">
      {cards.map((c) => (
        <div key={c.label} className="rounded-xl bg-desk px-4 py-3">
          <dt className="text-xs text-ink-soft">{c.label}</dt>
          <dd className="font-serif text-3xl">{c.value}</dd>
          <dd className="text-sm text-ink-soft">{c.detail.filter(Boolean).join(" · ")}</dd>
        </div>
      ))}
    </dl>
  );
}
