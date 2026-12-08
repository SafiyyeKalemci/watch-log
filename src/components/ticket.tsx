import { shortDate } from "@/lib/format";
import { getMood } from "@/lib/moods";
import { MoodChip } from "./mood-chip";
import { Poster } from "./poster";
import { Stars } from "./stars";

export type TicketData = {
  watched_at: string | null;
  rating: number | null;
  mood: string | null;
  note: string | null;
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
        <div className="flex min-w-0 flex-1 items-center gap-4 py-3 pl-6 pr-4">
          <Poster path={e.titles.poster_path} title={e.titles.title} width={52} />
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.15em]">
              SİNEMADA İZLENDİ · {shortDate(e.watched_at).toLocaleUpperCase("tr-TR")}
            </p>
            <p className="truncate font-serif text-xl text-ink">{e.titles.title}</p>
            {e.note && <p className="truncate font-hand text-xl">{e.note}</p>}
          </div>
        </div>
        <div
          className="flex w-[136px] shrink-0 flex-col items-center justify-center gap-1.5 border-l-2 border-dashed py-3 pl-2 pr-4 text-center"
          style={{
            background: `color-mix(in srgb, ${bg} 82%, ${fg})`,
            borderColor: `color-mix(in srgb, ${fg} 35%, transparent)`,
          }}
        >
          {e.rating ? <Stars rating={e.rating} /> : <span className="text-xs font-bold">puansız</span>}
          <MoodChip mood={e.mood} />
          {e.cinema_name && <span className="line-clamp-2 text-xs font-bold">{e.cinema_name}</span>}
        </div>
      </div>
    </div>
  );
}
