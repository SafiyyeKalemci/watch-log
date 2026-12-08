"use client";

import { MOODS, type MoodKey } from "@/lib/moods";

/** The seven mood buttons; tap again to clear. Sends the key as `name`. */
export function MoodPicker({
  name,
  value,
  onChange,
}: {
  name: string;
  value: MoodKey | null;
  onChange: (mood: MoodKey | null) => void;
}) {
  return (
    <fieldset>
      {value && <input type="hidden" name={name} value={value} />}
      <div className="mb-2 flex items-baseline justify-between">
        <legend className="text-sm font-bold">Sende ne bıraktı?</legend>
        <span className="text-xs text-ink-soft">isteğe bağlı</span>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {MOODS.map((m) => {
          const on = value === m.key;
          return (
            <button
              key={m.key}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? null : m.key)}
              className="h-11 rounded-xl border-2 text-sm font-bold"
              style={{
                background: on ? m.bg : "var(--color-card)",
                borderColor: on ? m.fg : m.bg,
                color: m.fg,
              }}
            >
              {m.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
