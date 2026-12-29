"use client";

import { useState } from "react";

export const LONG_NOTE_MAX = 5000;

/**
 * The long note: hidden behind a "+ Uzun not ekle" button until needed (or
 * open straight away when editing an entry that has one). Public, shown in
 * full on the title page.
 */
export function LongNoteField({ defaultValue = "" }: { defaultValue?: string }) {
  const [open, setOpen] = useState(defaultValue !== "");
  const [length, setLength] = useState(defaultValue.length);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="w-fit text-sm font-bold text-rose-ink">
        + Uzun not ekle
      </button>
    );
  }

  return (
    <>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <label htmlFor="long_note" className="text-sm font-bold">
          Uzun not <span className="font-normal text-ink-soft">(herkese açık, yapımın sayfasında görünür)</span>
        </label>
        <span className="shrink-0 text-xs text-ink-soft" aria-live="polite">
          {length} / {LONG_NOTE_MAX}
        </span>
      </div>
      <textarea
        id="long_note"
        name="long_note"
        rows={6}
        maxLength={LONG_NOTE_MAX}
        defaultValue={defaultValue}
        onChange={(e) => setLength(e.target.value.length)}
        placeholder="anlatmak istediğin her şey…"
        className="rounded-xl border border-line bg-card px-3 py-2 leading-relaxed outline-none focus:border-ink-soft"
      />
    </>
  );
}
