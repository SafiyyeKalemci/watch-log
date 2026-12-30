import { ISO_NUMERIC } from "@/lib/iso-numeric";
import { MOODS } from "@/lib/moods";
import type { Places } from "@/lib/places";
import { PlacesGlobe } from "./places-globe";

// The notebook's own colors, in turn, for languages and countries (they mean nothing here)
const COLORS = MOODS.map((m) => m.bg);

/** "Bu yıl nerelere gittim?": the languages and countries of a period's titles */
export function PlacesSection({ places, period }: { places: Places; period: "ay" | "yıl" }) {
  if (places.countries.length === 0 && places.languages.length === 0) return null;
  const top = places.countries[0] ?? null;
  const most = places.languages[0]?.count ?? 1;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-serif text-2xl">Bu {period} nerelere gittim?</h2>
        {top && <p className="font-hand text-xl text-ink-soft">en çok uğradığım yer: {top.name}</p>}
      </div>

      <dl className="flex flex-wrap gap-3">
        {[
          ["Ülke", places.countries.length],
          ["Dil", places.languages.length],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-line bg-card px-4 py-2">
            <dt className="text-xs text-ink-soft">{label}</dt>
            <dd className="font-bold">{value}</dd>
          </div>
        ))}
      </dl>

      {places.countries.length > 0 && (
        <PlacesGlobe
          countries={places.countries.map((c, i) => ({
            numeric: ISO_NUMERIC[c.code] ?? null,
            name: c.name,
            count: c.count,
            color: COLORS[i % COLORS.length],
            titles: c.titles,
          }))}
        />
      )}

      {places.languages.length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-bold text-ink-soft">Diller</h3>
          <ul className="flex flex-col gap-2">
            {places.languages.map((l, i) => (
              <li key={l.code} className="grid grid-cols-[90px_minmax(0,1fr)_28px] items-center gap-3 text-sm">
                <span>{l.name}</span>
                <span aria-hidden className="h-3 overflow-hidden rounded-full bg-desk">
                  <span
                    className="block h-full rounded-full"
                    style={{ width: `${(l.count / most) * 100}%`, background: COLORS[i % COLORS.length] }}
                  />
                </span>
                <span className="text-right text-xs text-ink-soft">{l.count}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
