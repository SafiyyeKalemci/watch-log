"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import type { HeatDay, HeatWeek } from "@/lib/journal-build";
import { longDate } from "@/lib/dates";
import { getMood, MOODS } from "@/lib/moods";
import { seasonsLabel } from "@/lib/seasons";
import { MoodChip } from "./mood-chip";
import { NotebookCard } from "./notebook-card";
import { NotePreview } from "./note-preview";
import { Ticket } from "./ticket";
import { Poster } from "./poster";
import { Stars } from "./stars";

const EMPTY = "#EEE6D8";
const NO_MOOD = "#D9CFBE";
const DAY_LABELS = ["Pzt", "", "Çar", "", "Cum", "", "Paz"];

export function cellStyle(day: HeatDay): React.CSSProperties {
  switch (day.state) {
    case "future":
      return { border: "1.5px dashed #DCD2C0" };
    case "empty":
      return { background: EMPTY };
    case "watched":
      return { background: NO_MOOD };
    case "mood":
      return { background: getMood(day.mood)?.bg };
  }
}

/**
 * One square per day, one column per week, newest week on the right.
 * Tap a day to see what was watched underneath, like GitHub's contribution graph.
 */
export function Heatmap({ weeks, initialDay }: { weeks: HeatWeek[]; initialDay: string }) {
  const [selected, setSelected] = useState(initialDay);
  const selectedDay = weeks.flatMap((w) => w.days).find((d) => d.date === selected) ?? null;

  // On narrow screens the map scrolls sideways; open it on the newest week
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, []);

  return (
    <div>
      <div className="flex gap-3">
        <div aria-hidden className="flex shrink-0 flex-col gap-1 pt-[23px] text-[11px] text-ink-soft md:gap-[3px]">
          {DAY_LABELS.map((label, i) => (
            <span key={i} className="h-[18px] leading-[18px] md:h-3 md:leading-3">
              {label}
            </span>
          ))}
        </div>
        <div
          ref={scroller}
          role="group"
          aria-label="Son bir yılın duygu haritası. Bir güne dokunarak o gün izlenenleri gör."
          className="flex min-w-0 gap-1 overflow-x-auto p-0.5 pb-1 md:gap-[3px]"
        >
          {weeks.map((week, i) => (
            <Fragment key={week.days[0].date}>
              {/* A thin line before each week that starts a new month */}
              {i > 0 && week.label && <span aria-hidden className="mt-[19px] w-px shrink-0 bg-[#B9AE9C]" />}
              <div className="flex shrink-0 flex-col gap-1 md:gap-[3px]">
                {/* The month name may run over the next weeks without widening this one */}
                <span className="relative h-[19px]">
                  <span className="absolute left-0 top-0 whitespace-nowrap text-xs text-ink-soft">{week.label}</span>
                </span>
                {week.days.map((day) =>
                  day.state === "future" ? (
                    <span key={day.date} aria-hidden className="block h-[18px] w-[18px] md:h-3 md:w-3 rounded-[3px]" style={cellStyle(day)} />
                  ) : (
                    <button
                      key={day.date}
                      type="button"
                      title={day.tooltip}
                      aria-label={day.tooltip}
                      aria-pressed={day.date === selected}
                      onClick={() => setSelected(day.date)}
                      className={`block h-[18px] w-[18px] md:h-3 md:w-3 rounded-[3px] transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink ${
                        day.date === selected ? "outline-2 outline-offset-1 outline-ink" : ""
                      }`}
                      style={cellStyle(day)}
                    />
                  ),
                )}
              </div>
            </Fragment>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {MOODS.map((m) => (
          <Link
            key={m.key}
            href={`/moods?mood=${m.key}`}
            title={m.meaning}
            className="rounded-full px-3 py-1 text-[13px] font-bold transition-transform hover:-translate-y-px"
            style={{ background: m.bg, color: m.fg }}
          >
            {m.label}
          </Link>
        ))}
        <span className="ml-1 flex items-center gap-1.5 text-[13px] text-ink-soft">
          <span aria-hidden className="h-3.5 w-3.5 rounded-[3px]" style={{ background: NO_MOOD }} /> duygu seçilmedi
        </span>
        <span className="flex items-center gap-1.5 text-[13px] text-ink-soft">
          <span aria-hidden className="h-3.5 w-3.5 rounded-[3px]" style={{ background: EMPTY }} /> izlenmedi
        </span>
      </div>

      {selectedDay && <DayPanel day={selectedDay} />}
    </div>
  );
}

/** The selected day's entries, under the heatmap (also used by the monthly page) */
export function DayPanel({ day, className = "mt-5" }: { day: HeatDay; className?: string }) {
  return (
    <section aria-live="polite" className={`${className} rounded-xl border border-line bg-card px-4 py-4 sm:px-5`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="font-serif text-xl first-letter:uppercase">{longDate(day.date)}</h2>
        <MoodChip mood={day.mood} />
      </div>

      {day.entries.length === 0 ? (
        <p className="mt-1 font-hand text-xl text-ink-soft">bu gün bir şey izlenmedi</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {day.entries.map((e) => {
            const mood = getMood(e.mood);
            // Cinema visits as tickets, everything else on a torn notebook page
            if (e.atCinema) {
              return (
                <li key={e.id}>
                  <Link href={`/titles/${e.titleId}`} className="block transition-transform hover:-translate-y-0.5">
                    <Ticket
                      entry={{
                        watched_at: day.date,
                        rating: e.rating,
                        mood: e.mood,
                        note: e.note,
                        more: e.more,
                        cinema_name: null,
                        titles: { title: e.title, poster_path: e.posterPath },
                      }}
                    />
                  </Link>
                </li>
              );
            }
            return (
              <li key={e.id}>
                <Link href={`/titles/${e.titleId}`} className="block transition-transform hover:-translate-y-0.5">
                  <NotebookCard mood={e.mood}>
                    <span className="flex items-center gap-3 py-1">
                    <Poster path={e.posterPath} title={e.title} width={36} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-3">
                        <span className="text-lg font-bold">{e.title}</span>
                        <span className="text-sm text-ink-soft">
                          {e.kind === "season" ? `${seasonsLabel(e.seasons)} bitti` : e.atCinema ? "sinemada" : "film"}
                        </span>
                        {e.rating && <Stars rating={e.rating} />}
                        {/* Phones: the mood goes under the title instead of squeezing it */}
                        <MoodChip mood={e.mood} className="sm:hidden" />
                      </span>
                      <NotePreview note={e.note} more={e.more} color={mood?.fg ?? "#625C6E"} />
                    </span>
                    <MoodChip mood={e.mood} className="hidden shrink-0 sm:inline" />
                    </span>
                  </NotebookCard>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
