"use client";

import { useState } from "react";
import type { HeatDay } from "@/lib/journal-build";
import { cellStyle, DayPanel } from "./heatmap";

const WEEKDAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

/**
 * One month as a small mood calendar, Monday first. Tap a day to see what
 * was watched beside it (underneath on narrow screens).
 */
export function MonthCalendar({
  days,
  offset,
  initialDay,
}: {
  days: HeatDay[];
  /** Empty squares before the 1st */
  offset: number;
  initialDay: string | null;
}) {
  const [selected, setSelected] = useState(initialDay);
  const selectedDay = days.find((d) => d.date === selected) ?? null;

  return (
    <div className="flex flex-wrap items-start gap-5">
      <div
        role="group"
        aria-label="Ayın duygu takvimi. Bir güne dokunarak o gün izlenenleri gör."
        className="grid w-fit grid-cols-[repeat(7,2.25rem)] gap-1.5"
      >
        {WEEKDAYS.map((w) => (
          <span key={w} aria-hidden className="text-center text-xs text-ink-soft">
            {w}
          </span>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={`pad-${i}`} aria-hidden />
        ))}
        {days.map((day) => {
          const number = Number(day.date.slice(8));
          return day.state === "future" ? (
            <span
              key={day.date}
              aria-hidden
              className="flex h-9 w-9 items-center justify-center rounded-md text-xs text-ink-soft/60"
              style={cellStyle(day)}
            >
              {number}
            </span>
          ) : (
            <button
              key={day.date}
              type="button"
              title={day.tooltip}
              aria-label={day.tooltip}
              aria-pressed={day.date === selected}
              onClick={() => setSelected(day.date)}
              className={`flex h-9 w-9 items-center justify-center rounded-md text-xs font-semibold text-ink/70 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink ${
                day.date === selected ? "outline-2 outline-offset-1 outline-ink" : ""
              }`}
              style={cellStyle(day)}
            >
              {number}
            </button>
          );
        })}
      </div>
      <div className="min-w-0 flex-[1_1_280px]">
        {selectedDay ? (
          <DayPanel day={selectedDay} className="" />
        ) : (
          <p className="font-hand text-xl text-ink-soft">bir güne dokun, o gün izlediklerin burada açılsın</p>
        )}
      </div>
    </div>
  );
}
