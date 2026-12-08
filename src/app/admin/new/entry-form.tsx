"use client";

import { useSearchParams } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { MoodPicker } from "@/components/mood-picker";
import { Poster } from "@/components/poster";
import { StarPicker } from "@/components/star-picker";
import { MOODS, type MoodKey } from "@/lib/moods";
import type { SearchResult, TitleDetails } from "@/lib/tmdb";
import { createEntry, type EntryFormState } from "./actions";

type TitleInfo = {
  details: TitleDetails;
  next: { season: number; episode: number } | null;
  watchedBefore: boolean;
};

type DateMode = "today" | "yesterday" | "pick" | "unknown";

const initialState: EntryFormState = { error: null };

/** YYYY-MM-DD in the browser's own time zone */
function localDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

async function fetchTitle(type: string, tmdbId: number): Promise<TitleInfo> {
  const res = await fetch(`/api/tmdb/title?type=${type}&id=${tmdbId}`);
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as TitleInfo;
}

export function EntryForm() {
  const [state, formAction, pending] = useActionState(createEntry, initialState);

  // Opened from an "izlemeye devam" card: /admin/new?type=tv&id=123
  const params = useSearchParams();
  const presetType = params.get("type");
  const presetId = Number(params.get("id"));
  const hasPreset = (presetType === "tv" || presetType === "movie") && presetId > 0;

  // Search
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Selected title
  const [info, setInfo] = useState<TitleInfo | null>(null);
  const [loadingTitle, setLoadingTitle] = useState(hasPreset);

  // Entry fields
  const [season, setSeason] = useState(1);
  const [episode, setEpisode] = useState(1);
  const [dateMode, setDateMode] = useState<DateMode>("today");
  const [pickedDate, setPickedDate] = useState("");
  const [mood, setMood] = useState<MoodKey | null>(null);
  const [atCinema, setAtCinema] = useState(false);
  const [showPrivate, setShowPrivate] = useState(false);

  // Debounced search: waits until typing pauses for 300 ms
  useEffect(() => {
    if (query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const res = await fetch(`/api/tmdb/search?q=${encodeURIComponent(query.trim())}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { results: SearchResult[] };
        setResults(data.results);
      } catch (error) {
        // A newer keystroke cancelled this request: expected, not an error
        if (controller.signal.aborted) return;
        setSearchError("Arama yapılamadı, tekrar dene.");
        console.error(error);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function applyTitle(data: TitleInfo) {
    setInfo(data);
    setSeason(data.next?.season ?? data.details.seasons[0]?.number ?? 1);
    setEpisode(data.next?.episode ?? 1);
    setResults([]);
  }

  // Load the preset title once
  useEffect(() => {
    if (!hasPreset) return;
    let cancelled = false;
    fetchTitle(presetType!, presetId)
      .then((data) => {
        if (!cancelled) applyTitle(data);
      })
      .catch((error) => {
        if (cancelled) return;
        console.error(error);
        setSearchError("Yapım bilgileri alınamadı, aramadan seçebilirsin.");
      })
      .finally(() => {
        if (!cancelled) setLoadingTitle(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hasPreset, presetType, presetId]);

  async function selectTitle(result: SearchResult) {
    setLoadingTitle(true);
    setSearchError(null);
    try {
      applyTitle(await fetchTitle(result.type, result.tmdbId));
    } catch (error) {
      setSearchError("Yapım bilgileri alınamadı, tekrar dene.");
      console.error(error);
    } finally {
      setLoadingTitle(false);
    }
  }

  function changeTitle() {
    setInfo(null);
    setQuery("");
    setAtCinema(false);
  }

  // The date is worked out at submit time, in the browser's time zone
  function submit(formData: FormData) {
    const watchedAt =
      dateMode === "today" ? localDate(0)
      : dateMode === "yesterday" ? localDate(1)
      : dateMode === "pick" ? pickedDate
      : "";
    formData.set("watched_at", watchedAt);
    formAction(formData);
  }

  // ---------------------------------------------------------------------
  // Step 1: search
  if (!info) {
    return (
      <div className="flex flex-col gap-4">
        <label htmlFor="search" className="font-hand text-2xl text-ink-soft">
          ne izledin?
        </label>
        <input
          id="search"
          type="search"
          autoFocus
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
        {loadingTitle && <p className="text-sm text-ink-soft">Yapım açılıyor…</p>}
        {searchError && <p role="alert" className="font-hand text-xl text-rose-ink">{searchError}</p>}

        <ul className="flex flex-col gap-2">
          {results.map((r) => (
            <li key={`${r.type}-${r.tmdbId}`}>
              <button
                type="button"
                onClick={() => selectTitle(r)}
                disabled={loadingTitle}
                className="flex w-full items-center gap-3 rounded-xl border border-line bg-card p-2.5 text-left hover:border-ink-soft"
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
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  // ---------------------------------------------------------------------
  // Step 2: the entry
  const { details } = info;
  const isTv = details.type === "tv";
  const seasonInfo = details.seasons.find((s) => s.number === season);
  const maxEpisode = seasonInfo?.episodeCount ?? 1;
  const seasonNumbers = details.seasons.map((s) => s.number);

  return (
    <form action={submit} className="flex flex-col gap-6">
      <input type="hidden" name="tmdb_id" value={details.tmdbId} />
      <input type="hidden" name="type" value={details.type} />

      {/* Selected title */}
      <div className="relative flex items-center gap-3 rounded-xl border border-line bg-card p-3">
        <span
          aria-hidden
          className="washi -top-2 left-6 h-4 w-16 -rotate-3"
          style={{ background: MOODS.find((m) => m.key === mood)?.bg ?? "#E6DCCB" }}
        />
        <Poster path={details.posterPath} title={details.title} width={52} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{details.title}</p>
          <p className="truncate text-sm text-ink-soft">
            {isTv ? "Dizi" : "Film"}
            {details.year ? ` · ${details.year}` : ""}
            {details.genres.length ? ` · ${details.genres.slice(0, 2).join(", ")}` : ""}
          </p>
        </div>
        <button type="button" onClick={changeTitle} className="text-sm font-bold text-rose-ink">
          Değiştir
        </button>
      </div>

      {/* Season / episode */}
      {isTv && (
        <div className="flex flex-col gap-2">
          {info.next === null && info.watchedBefore && (
            <p className="font-hand text-xl text-ink-soft">bu diziyi bitirmişsin, yine de bir bölüm ekleyebilirsin</p>
          )}
          <div className="flex gap-3">
            <Stepper
              label="Sezon"
              name="season"
              value={season}
              canDown={seasonNumbers.some((n) => n < season)}
              canUp={seasonNumbers.some((n) => n > season)}
              onDown={() => {
                const prev = [...seasonNumbers].reverse().find((n) => n < season);
                if (prev !== undefined) { setSeason(prev); setEpisode(1); }
              }}
              onUp={() => {
                const next = seasonNumbers.find((n) => n > season);
                if (next !== undefined) { setSeason(next); setEpisode(1); }
              }}
            />
            <Stepper
              label="Bölüm"
              name="episode"
              value={episode}
              canDown={episode > 1}
              canUp={episode < maxEpisode}
              onDown={() => setEpisode((e) => Math.max(1, e - 1))}
              onUp={() => setEpisode((e) => Math.min(maxEpisode, e + 1))}
            />
          </div>
          {info.next && info.watchedBefore && (
            <p className="text-sm text-ink-soft">Sıradaki bölüm otomatik seçildi.</p>
          )}
        </div>
      )}

      {/* Date */}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-bold">Ne zaman?</legend>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["today", "Bugün"],
              ["yesterday", "Dün"],
              ["pick", "Tarih seç"],
              ["unknown", "Bilmiyorum"],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              aria-pressed={dateMode === mode}
              onClick={() => setDateMode(mode)}
              className={`h-10 rounded-full px-4 text-sm font-bold ${
                dateMode === mode
                  ? "bg-ink text-paper"
                  : mode === "unknown"
                    ? "border border-dashed border-ink-soft/50 text-ink-soft"
                    : "border border-line bg-card"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {dateMode === "pick" && (
          <input
            type="date"
            required
            aria-label="İzleme tarihi"
            value={pickedDate}
            onChange={(e) => setPickedDate(e.target.value)}
            className="mt-1 h-11 w-fit rounded-xl border border-line bg-card px-3"
          />
        )}
        {dateMode === "unknown" && (
          <p className="text-sm text-ink-soft">Listede ve puanlarda görünür, ısı haritasına girmez.</p>
        )}
      </fieldset>

      {/* Mood */}
      <MoodPicker name="mood" value={mood} onChange={setMood} />

      {/* Movie-only: rating, cinema */}
      {!isTv && (
        <>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-bold">Puan</p>
            <StarPicker name="rating" />
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-dashed border-[#E79AAE] bg-card p-4">
            <label className="flex items-center gap-3 font-bold">
              <input
                type="checkbox"
                name="at_cinema"
                checked={atCinema}
                onChange={(e) => setAtCinema(e.target.checked)}
                className="h-5 w-5 accent-[#7A3346]"
              />
              Sinemada izledim
            </label>
            {atCinema && (
              <input
                name="cinema_name"
                placeholder="Sinema ve salon (isteğe bağlı)"
                maxLength={80}
                aria-label="Sinema ve salon"
                className="h-11 rounded-xl border border-line bg-paper px-3"
              />
            )}
          </div>
        </>
      )}

      {/* Notes */}
      <div className="flex flex-col gap-2">
        <label htmlFor="note" className="text-sm font-bold">
          Kısa not <span className="font-normal text-ink-soft">(herkese açık)</span>
        </label>
        <textarea
          id="note"
          name="note"
          rows={2}
          maxLength={280}
          placeholder="aklında kalan bir şey…"
          className="resize-none rounded-xl border border-line bg-card px-3 py-1.5 font-hand text-2xl leading-[30px] outline-none [background-image:repeating-linear-gradient(transparent_0_29px,#EAE1D2_29px_30px)] focus:border-ink-soft"
        />
        {showPrivate ? (
          <>
            <label htmlFor="private_note" className="mt-2 text-sm font-bold">
              Özel not <span className="font-normal text-ink-soft">(sadece sen görürsün)</span>
            </label>
            <textarea
              id="private_note"
              name="private_note"
              rows={3}
              maxLength={2000}
              className="resize-none rounded-xl border border-line bg-card px-3 py-2 outline-none focus:border-ink-soft"
            />
          </>
        ) : (
          <button
            type="button"
            onClick={() => setShowPrivate(true)}
            className="w-fit text-sm font-bold text-rose-ink"
          >
            + Özel not ekle
          </button>
        )}
      </div>

      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="is_rewatch" className="h-5 w-5 accent-[#3E3A4F]" />
        Daha önce izlemiştim (tekrar izleme)
      </label>

      {state.error && (
        <p role="alert" className="font-hand text-xl text-rose-ink">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending || (dateMode === "pick" && !pickedDate)}
        className="flex h-13 items-center justify-center gap-2 rounded-2xl bg-ink py-3.5 font-bold text-paper hover:opacity-90 disabled:opacity-60"
      >
        <span
          aria-hidden
          className="h-3 w-3 rounded-full"
          style={{ background: MOODS.find((m) => m.key === mood)?.bg ?? "#E6DCCB" }}
        />
        {pending ? "Ekleniyor…" : "Deftere ekle"}
      </button>
    </form>
  );
}

function Stepper(props: {
  label: string;
  name: string;
  value: number;
  canDown: boolean;
  canUp: boolean;
  onDown: () => void;
  onUp: () => void;
}) {
  return (
    <div className="flex-1 rounded-xl border border-line bg-card px-3 py-2">
      <p className="text-xs text-ink-soft">{props.label}</p>
      <input type="hidden" name={props.name} value={props.value} />
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label={`${props.label} azalt`}
          onClick={props.onDown}
          disabled={!props.canDown}
          className="h-10 w-10 rounded-lg bg-desk text-lg disabled:opacity-40"
        >
          −
        </button>
        <span className="font-serif text-2xl" aria-live="polite">
          {props.value}
        </span>
        <button
          type="button"
          aria-label={`${props.label} artır`}
          onClick={props.onUp}
          disabled={!props.canUp}
          className="h-10 w-10 rounded-lg bg-desk text-lg disabled:opacity-40"
        >
          +
        </button>
      </div>
    </div>
  );
}
