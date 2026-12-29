"use client";

import { useSearchParams } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { LongNoteField } from "@/components/long-note-field";
import { MoodPicker } from "@/components/mood-picker";
import { Poster } from "@/components/poster";
import { StarPicker } from "@/components/star-picker";
import { TitleSearch } from "@/components/title-search";
import { MOODS, type MoodKey } from "@/lib/moods";
import { allSeasonsDone, seasonsLabel, type SeriesProgress } from "@/lib/seasons";
import { SHOW_STATUSES, type ShowStatus } from "@/lib/show-status";
import type { SearchResult, TitleDetails } from "@/lib/tmdb";
import { createEntry, type EntryFormState } from "./actions";
import { logError } from "@/lib/log";

type TitleInfo = { details: TitleDetails; progress: SeriesProgress | null };

/** What I set a season to in this form (seasons finished before are locked) */
type Mark = "current" | "done";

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

  // Selected title
  const [info, setInfo] = useState<TitleInfo | null>(null);
  const [loadingTitle, setLoadingTitle] = useState(hasPreset);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Series fields
  const [marks, setMarks] = useState<Map<number, Mark>>(new Map());
  const [status, setStatus] = useState<ShowStatus>("watching");

  // Entry fields
  const [dateMode, setDateMode] = useState<DateMode>("today");
  const [pickedDate, setPickedDate] = useState("");
  const [mood, setMood] = useState<MoodKey | null>(null);
  const [atCinema, setAtCinema] = useState(false);
  const [showPrivate, setShowPrivate] = useState(false);

  function applyTitle(data: TitleInfo) {
    setInfo(data);
    const p = data.progress;
    const firstSeason = data.details.seasons[0]?.number;
    // A new series starts on its first season; a known one opens as it is
    const current = p ? p.currentSeason : (firstSeason ?? null);
    setMarks(current !== null && !p?.finishedSeasons.includes(current) ? new Map([[current, "current"]]) : new Map());
    setStatus((p?.status as ShowStatus | undefined) ?? "watching");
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
        logError("new-entry", error);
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
      logError("new-entry", error);
    } finally {
      setLoadingTitle(false);
    }
  }

  function changeTitle() {
    setInfo(null);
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
    formData.set("today", localDate(0));
    formAction(formData);
  }

  // ---------------------------------------------------------------------
  // Step 1: search
  if (!info) {
    return (
      <div className="flex flex-col gap-4">
        <TitleSearch label="ne izledin?" onSelect={selectTitle} disabled={loadingTitle} autoFocus={!hasPreset} />
        {loadingTitle && <p className="text-sm text-ink-soft">Yapım açılıyor…</p>}
        {searchError && (
          <p role="alert" className="font-hand text-xl text-rose-ink">
            {searchError}
          </p>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------
  // Step 2: the entry
  const { details } = info;
  const isTv = details.type === "tv";
  const finishedBefore = info.progress?.finishedSeasons ?? [];
  const newlyDone = [...marks].filter(([, m]) => m === "done").map(([n]) => n).sort((x, y) => x - y);
  const current = [...marks].find(([, m]) => m === "current")?.[0] ?? null;
  const everythingDone = allSeasonsDone(details.seasons, [...finishedBefore, ...newlyDone]);
  // Films always get a date; a series only when a season is finished now
  const asksWhen = !isTv || newlyDone.length > 0;

  /** Tap a season: boş → izliyorum → bitti → boş. Only one season can be in progress. */
  function cycleSeason(n: number) {
    const next = new Map(marks);
    const mark = next.get(n);
    if (!mark) {
      for (const [k, m] of next) if (m === "current") next.delete(k);
      next.set(n, "current");
    } else if (mark === "current") {
      next.set(n, "done");
    } else {
      next.delete(n);
    }
    applyMarks(next);
  }

  /** "Tamamını izledim": every season not finished yet becomes finished */
  function finishAll() {
    const next = new Map<number, Mark>();
    for (const s of details.seasons) if (!finishedBefore.includes(s.number)) next.set(s.number, "done");
    applyMarks(next);
  }

  /** Keeps the status in step with the seasons; it can still be changed by hand */
  function applyMarks(next: Map<number, Mark>) {
    setMarks(next);
    const done = [...next].filter(([, m]) => m === "done").map(([n]) => n);
    if (allSeasonsDone(details.seasons, [...finishedBefore, ...done])) setStatus("completed");
    else if (status === "completed") setStatus("watching");
  }

  function chooseStatus(next: ShowStatus) {
    setStatus(next);
    // A finished series has no season in progress
    if (next === "completed" && current !== null) {
      const cleared = new Map(marks);
      cleared.delete(current);
      setMarks(cleared);
    }
  }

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

      {/* Series: seasons and status */}
      {isTv && (
        <>
          <input type="hidden" name="status" value={status} />
          {current !== null && <input type="hidden" name="current" value={current} />}
          {newlyDone.map((n) => (
            <input key={n} type="hidden" name="done" value={n} />
          ))}

          <fieldset className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <legend className="text-sm font-bold">Sezonlar</legend>
              <span className="text-xs text-ink-soft">dokun: izliyorum → bitti → boş</span>
            </div>
            {details.seasons.length === 0 ? (
              <p className="text-sm text-ink-soft">TMDB bu dizi için sezon bilgisi vermiyor.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {details.seasons.map((s) => (
                  <SeasonBox
                    key={s.number}
                    number={s.number}
                    episodes={s.episodeCount}
                    state={finishedBefore.includes(s.number) ? "before" : (marks.get(s.number) ?? "todo")}
                    onClick={() => cycleSeason(s.number)}
                  />
                ))}
              </div>
            )}
            {details.seasons.length > 0 && !everythingDone && (
              <button type="button" onClick={finishAll} className="w-fit text-sm font-bold text-rose-ink">
                Dizinin tamamını izledim
              </button>
            )}
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-sm font-bold">Durum</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SHOW_STATUSES.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  aria-pressed={status === s.key}
                  onClick={() => chooseStatus(s.key)}
                  className={`h-11 rounded-xl text-sm font-bold ${
                    status === s.key ? "bg-ink text-paper" : "border border-line bg-card hover:border-ink-soft"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </fieldset>

          {(status === "completed" || status === "dropped") && (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-bold">
                Genel puan <span className="font-normal text-ink-soft">(dizinin tamamı için)</span>
              </p>
              <StarPicker name="rating" defaultValue={info.progress?.rating ?? 0} />
            </div>
          )}

          {newlyDone.length > 0 && (
            <p className="font-hand text-2xl text-ink-soft">{seasonsLabel(newlyDone)} bitti, nasıldı?</p>
          )}
        </>
      )}

      {asksWhen && (
        <>
          {/* Date */}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-bold">{isTv ? "Ne zaman bitirdin?" : "Ne zaman?"}</legend>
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
            <LongNoteField />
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

          {!isTv && (
            <label className="flex items-center gap-3 text-sm">
              <input type="checkbox" name="is_rewatch" className="h-5 w-5 accent-[#3E3A4F]" />
              Daha önce izlemiştim (tekrar izleme)
            </label>
          )}
        </>
      )}

      {state.error && (
        <p role="alert" className="font-hand text-xl text-rose-ink">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending || (asksWhen && dateMode === "pick" && !pickedDate)}
        className="flex h-13 items-center justify-center gap-2 rounded-2xl bg-ink py-3.5 font-bold text-paper hover:opacity-90 disabled:opacity-60"
      >
        <span
          aria-hidden
          className="h-3 w-3 rounded-full"
          style={{ background: MOODS.find((m) => m.key === mood)?.bg ?? "#E6DCCB" }}
        />
        {pending ? "Kaydediliyor…" : asksWhen ? "Deftere ekle" : "Kaydet"}
      </button>
    </form>
  );
}

function SeasonBox(props: {
  number: number;
  episodes: number;
  state: "before" | "todo" | Mark;
  onClick: () => void;
}) {
  const label = {
    before: "bitirdin",
    todo: "izlenmedi",
    current: "izliyorum",
    done: "bitti",
  }[props.state];
  const look = {
    before: "border border-line bg-desk text-ink-soft",
    todo: "border border-line bg-card hover:border-ink-soft",
    current: "border-2 border-dashed border-ink bg-paper",
    done: "border border-[#86C29A] bg-[#A9D8B6] text-[#2F5A3E]",
  }[props.state];

  return (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.state === "before"}
      aria-label={`${props.number}. sezon, ${props.episodes} bölüm: ${label}`}
      title={`${props.episodes} bölüm`}
      className={`flex h-16 w-20 flex-col items-center justify-center rounded-xl text-center ${look}`}
    >
      <span className="font-serif text-xl leading-none">
        {props.state === "before" || props.state === "done" ? "✓ " : ""}
        {props.number}
      </span>
      <span className="mt-1 text-[11px] font-bold">{label}</span>
    </button>
  );
}
