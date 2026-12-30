"use client";

import { useState, useTransition } from "react";
import { TitleSearch } from "@/components/title-search";
import type { SearchResult } from "@/lib/tmdb";
import { addToWatchlist, type AddResult } from "./actions";

/** Search TMDB and add a pick to the list in one tap */
export function WatchlistAdder({ listId, listName }: { listId: number | null; listName: string }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<AddResult | null>(null);

  function add(r: SearchResult) {
    startTransition(async () => {
      setResult(await addToWatchlist(r.type, r.tmdbId, listId));
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <TitleSearch label={`“${listName}” listesine ekle`} onSelect={add} disabled={pending} actionHint="+ ekle" />
      {pending && <p className="text-sm text-ink-soft">Ekleniyor…</p>}
      {result && !pending && (
        <p role="status" className={`font-hand text-xl ${result.ok ? "text-[#2F5A3E]" : "text-rose-ink"}`}>
          {result.message}
        </p>
      )}
    </div>
  );
}
