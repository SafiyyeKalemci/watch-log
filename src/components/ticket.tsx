import { shortDate } from "@/lib/format";
import { hasMore } from "@/lib/journal-build";
import { getMood } from "@/lib/moods";
import { MoodChip } from "./mood-chip";
import { Poster } from "./poster";
import { Stars } from "./stars";

export type TicketData = {
  watched_at: string | null;
  rating: number | null;
  mood: string | null;
  note: string | null;
  long_note?: string | null;
  /** Whether "devamını oku" shows; worked out from the notes when not given */
  more?: boolean;
  cinema_name: string | null;
  titles: { title: string; poster_path: string | null };
};

/** Plain paper for cinema visits without a mood */
const DEFAULT_COLORS = { bg: "#FFFDF8", fg: "#625C6E" };

/**
 * A cinema visit, drawn as a torn ticket stub. The paper takes the color of
 * the mood the film left; the stub on the right holds the rating.
 */
export function Ticket({ entry: e }: { entry: TicketData }) {
  const { bg, fg } = getMood(e.mood) ?? DEFAULT_COLORS;

  return (
    // The outer drop-shadow traces the torn outline, so a white ticket still stands out
    <div className="-rotate-[0.8deg] [filter:drop-shadow(0_0_0.6px_rgba(62,58,79,0.45))]">
      <div className="ticket-edges flex" style={{ background: bg, color: fg }}>
        {/* Phones: as slim as the other journal lines; wider screens: a roomier stub */}
        <div className="flex min-w-0 flex-1 items-center gap-3 py-2 pl-5 pr-3 sm:gap-4 sm:pl-6 sm:pr-4">
          <Poster path={e.titles.poster_path} title={e.titles.title} width={44} className="h-auto w-10 sm:w-11" />
          <div className="min-w-0">
            <p className="whitespace-nowrap text-[10px] font-bold tracking-[0.1em] sm:text-[11px] sm:tracking-[0.15em]">
              <span className="sm:hidden">SİNEMA</span>
              <span className="hidden sm:inline">SİNEMADA İZLENDİ</span> ·{" "}
              {shortDate(e.watched_at).toLocaleUpperCase("tr-TR")}
            </p>
            <p className="truncate text-lg font-bold leading-snug text-ink">{e.titles.title}</p>
            {e.note && <p className="truncate font-hand text-lg leading-snug sm:text-xl">{e.note}</p>}
            {(e.more ?? hasMore(e)) && <p className="text-xs font-bold">devamını oku →</p>}
          </div>
        </div>
        <div
          className="flex w-[92px] shrink-0 flex-col items-center justify-center gap-1 border-l-2 border-dashed py-2 pl-1.5 pr-3 text-center sm:w-[136px] sm:gap-1.5 sm:pl-2 sm:pr-4"
          style={{
            background: `color-mix(in srgb, ${bg} 82%, ${fg})`,
            borderColor: `color-mix(in srgb, ${fg} 35%, transparent)`,
          }}
        >
          {e.rating ? (
            <>
              {/* Smaller stars on phones, where the stub is narrower */}
              <span className="sm:hidden">
                <Stars rating={e.rating} size={13} />
              </span>
              <span className="hidden sm:inline">
                <Stars rating={e.rating} />
              </span>
            </>
          ) : (
            <span className="text-xs font-bold">puansız</span>
          )}
          <MoodChip mood={e.mood} />
          {e.cinema_name && <span className="hidden text-xs font-bold sm:line-clamp-2">{e.cinema_name}</span>}
        </div>
      </div>
    </div>
  );
}
