"use client";

import { useEffect, useState } from "react";
import type { SearchResult } from "@/lib/tmdb";
import { Poster } from "./poster";
import { logError } from "@/lib/log";

/**
 * TMDB search box with debounced results. Used by the entry form and the
 * watchlist; what happens on a pick is up to the parent.
 */
export function TitleSearch({
  label,
  onSelect,
  disabled = false,
  actionHint,
  autoFocus = false,
}: {
  label: string;
  onSelect: (result: SearchResult) => void;
  disabled?: boolean;
  /** Short text on the right of each result, e.g. "+ ekle" */
  actionHint?: string;
  autoFocus?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Waits until typing pauses for 300 ms
  useEffect(() => {
    if (query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setError(null);
      try {
        const res = await fetch(`/api/tmdb/search?q=${encodeURIComponent(query.trim())}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { results: SearchResult[] };
        setResults(data.results);
      } catch (err) {
        // A newer keystroke cancelled this request: expected, not an error
        if (controller.signal.aborted) return;
        setError("Arama yapılamadı, tekrar dene.");
        logError("tmdb-search", err);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <div className="flex flex-col gap-4">
      <label htmlFor="title-search" className="font-hand text-2xl text-ink-soft">
        {label}
      </label>
      <input
        id="title-search"
        type="search"
        autoFocus={autoFocus}
        autoComplete="off"
        placeholder="Film ya da dizi adı"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          if (e.target.value.trim().length < 2) setResults([]);
        }}
        className="h-12 rounded-xl border border-line bg-card px-4 outline-none focus:border-ink-soft focus:ring-2 focus:ring-[#D6C8EE]"
      />

      {searching && <p className="text-sm text-ink-soft">Aranıyor…</p>}
      {error && (
        <p role="alert" className="font-hand text-xl text-rose-ink">
          {error}
        </p>
      )}

      {results.length > 0 && (
        <ul className="flex flex-col gap-2">
          {results.map((r) => (
            <li key={`${r.type}-${r.tmdbId}`}>
              <button
                type="button"
                onClick={() => onSelect(r)}
                disabled={disabled}
                className="flex w-full items-center gap-3 rounded-xl border border-line bg-card p-2.5 text-left hover:border-ink-soft disabled:opacity-60"
              >
                <Poster path={r.posterPath} title={r.title} width={46} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{r.title}</span>
                  <span className="block truncate text-sm text-ink-soft">
                    {r.type === "movie" ? "Film" : "Dizi"}
                    {r.year ? ` · ${r.year}` : ""}
                    {r.originalTitle && r.originalTitle !== r.title ? ` · ${r.originalTitle}` : ""}
                  </span>
                </span>
                {actionHint && <span className="shrink-0 text-sm font-bold text-rose-ink">{actionHint}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
