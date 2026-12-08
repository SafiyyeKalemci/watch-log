"use client";

import { useState } from "react";
import { updateWatchNote } from "./actions";

/** The note under a watchlist item; tap to edit it in place */
export function NoteEditor({ id, note }: { id: number; note: string | null }) {
  const [editing, setEditing] = useState(false);

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        title={note ? "Notu düzenle" : undefined}
        className="group rounded-md text-left"
      >
        {note ? (
          <span className="font-hand text-xl text-ink-soft decoration-dashed underline-offset-4 group-hover:text-ink group-hover:underline">
            {note}
          </span>
        ) : (
          <span className="text-sm font-bold text-rose-ink underline-offset-4 group-hover:underline">+ not ekle</span>
        )}
      </button>
    );
  }

  return (
    <form
      action={async (formData) => {
        await updateWatchNote(formData);
        setEditing(false);
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <input type="hidden" name="id" value={id} />
      <input
        name="note"
        defaultValue={note ?? ""}
        maxLength={280}
        autoFocus
        aria-label="Not"
        placeholder="neden eklemiştin?"
        className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-card px-3 font-hand text-xl outline-none focus:border-ink-soft"
      />
      <button type="submit" className="h-10 rounded-xl bg-ink px-3 text-sm font-bold text-paper">
        Kaydet
      </button>
      <button type="button" onClick={() => setEditing(false)} className="h-10 px-2 text-sm font-bold text-ink-soft">
        Vazgeç
      </button>
    </form>
  );
}
