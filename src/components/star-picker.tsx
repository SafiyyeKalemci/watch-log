"use client";

import { useState } from "react";
import { ratingLabel } from "@/lib/rating";
import { Star, starFill } from "./stars";

/**
 * Pick a rating by tapping the left or right half of a star.
 * Stored as 1-10 in a hidden input; 0 means "no rating".
 */
export function StarPicker({
  name,
  defaultValue = 0,
  size = 36,
}: {
  name: string;
  defaultValue?: number;
  size?: number;
}) {
  const [value, setValue] = useState(defaultValue);
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value;

  return (
    <div className="flex items-center gap-3">
      <input type="hidden" name={name} value={value || ""} />
      <div className="flex gap-1" onMouseLeave={() => setHover(null)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className="relative" style={{ width: size, height: size }}>
            <Star fill={starFill(shown, i)} size={size} />
            {[i * 2 - 1, i * 2].map((v, half) => (
              <button
                key={v}
                type="button"
                aria-label={`${ratingLabel(v)} yıldız`}
                aria-pressed={value === v}
                onMouseEnter={() => setHover(v)}
                onFocus={() => setHover(v)}
                onBlur={() => setHover(null)}
                onClick={() => setValue(value === v ? 0 : v)}
                className={`absolute top-0 h-full w-1/2 rounded-sm focus-visible:outline-2 focus-visible:outline-[#D19A2A] ${
                  half === 0 ? "left-0" : "right-0"
                }`}
              />
            ))}
          </span>
        ))}
      </div>
      {value > 0 && (
        <button type="button" onClick={() => setValue(0)} className="text-sm font-bold text-ink-soft">
          Kaldır
        </button>
      )}
    </div>
  );
}
