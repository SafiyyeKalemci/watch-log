"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { MoodPicker } from "@/components/mood-picker";
import { Poster } from "@/components/poster";
import { StarPicker } from "@/components/star-picker";
import type { MoodKey } from "@/lib/moods";
import type { Season } from "@/lib/tmdb";
import { deleteEntry, updateEntry, type EditState } from "../actions";

export type EditableEntry = {
  id: number;
  kind: "movie" | "episode";
  season: number | null;
  episode: number | null;
  watched_at: string | null;
  rating: number | null;
  mood: MoodKey | null;
  note: string | null;
  privateNote: string | null;
  is_rewatch: boolean;
  at_cinema: boolean;
  cinema_name: string | null;
  titles: { type: "movie" | "tv"; tmdb_id: number; title: string; poster_path: string | null; year: number | null };
};

const initialState: EditState = { error: null };

const inputClass =
  "h-11 rounded-xl border border-line bg-card px-3 outline-none focus:border-ink-soft focus:ring-2 focus:ring-[#D6C8EE]";

export function EditEntryForm({ entry, seasons }: { entry: EditableEntry; seasons: Season[] }) {
  const [state, formAction, pending] = useActionState(updateEntry, initialState);
  const [mood, setMood] = useState<MoodKey | null>(entry.mood);
  const [unknownDate, setUnknownDate] = useState(entry.watched_at === null);
  const [atCinema, setAtCinema] = useState(entry.at_cinema);
  const isTv = entry.titles.type === "tv";

  return (
    <div className="flex flex-col gap-8">
      <form action={formAction} className="flex flex-col gap-6">
        <input type="hidden" name="id" value={entry.id} />

        <div className="flex items-center gap-3 rounded-xl border border-line bg-card p-3">
          <Poster path={entry.titles.poster_path} title={entry.titles.title} width={52} />
          <div className="min-w-0">
            <p className="truncate font-bold">{entry.titles.title}</p>
            <p className="text-sm text-ink-soft">
              {isTv ? "Dizi" : "Film"}
              {entry.titles.year ? ` · ${entry.titles.year}` : ""}
            </p>
          </div>
        </div>

        {isTv && (
          <div className="flex gap-3">
            <label className="flex flex-1 flex-col gap-1.5 text-sm font-bold">
              Sezon
              {seasons.length > 0 ? (
                <select name="season" defaultValue={entry.season ?? undefined} className={inputClass}>
                  {seasons.map((s) => (
                    <option key={s.number} value={s.number}>
                      {s.number}. sezon ({s.episodeCount} bölüm)
                    </option>
                  ))}
                </select>
              ) : (
                <input name="season" type="number" min={1} defaultValue={entry.season ?? 1} className={inputClass} />
              )}
            </label>
            <label className="flex flex-1 flex-col gap-1.5 text-sm font-bold">
              Bölüm
              <input name="episode" type="number" min={1} defaultValue={entry.episode ?? 1} className={inputClass} />
            </label>
          </div>
        )}

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-bold">Ne zaman?</legend>
          <input
            type="date"
            name="watched_at"
            aria-label="İzleme tarihi"
            defaultValue={entry.watched_at ?? ""}
            disabled={unknownDate}
            required={!unknownDate}
            className={`${inputClass} w-fit disabled:opacity-40`}
          />
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              name="unknown_date"
              checked={unknownDate}
              onChange={(e) => setUnknownDate(e.target.checked)}
              className="h-5 w-5 accent-[#3E3A4F]"
            />
            Tarihi bilmiyorum
          </label>
        </fieldset>

        <MoodPicker name="mood" value={mood} onChange={setMood} />

        {!isTv && (
          <>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-bold">Puan</p>
              <StarPicker name="rating" defaultValue={entry.rating ?? 0} />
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
                  defaultValue={entry.cinema_name ?? ""}
                  placeholder="Sinema ve salon (isteğe bağlı)"
                  maxLength={80}
                  aria-label="Sinema ve salon"
                  className={`${inputClass} bg-paper`}
                />
              )}
            </div>
          </>
        )}

        <div className="flex flex-col gap-2">
          <label htmlFor="note" className="text-sm font-bold">
            Kısa not <span className="font-normal text-ink-soft">(herkese açık)</span>
          </label>
          <textarea
            id="note"
            name="note"
            rows={2}
            maxLength={280}
            defaultValue={entry.note ?? ""}
            className="resize-none rounded-xl border border-line bg-card px-3 py-1.5 font-hand text-2xl leading-[30px] outline-none [background-image:repeating-linear-gradient(transparent_0_29px,#EAE1D2_29px_30px)] focus:border-ink-soft"
          />
          <label htmlFor="private_note" className="mt-2 text-sm font-bold">
            Özel not <span className="font-normal text-ink-soft">(sadece sen görürsün)</span>
          </label>
          <textarea
            id="private_note"
            name="private_note"
            rows={3}
            maxLength={2000}
            defaultValue={entry.privateNote ?? ""}
            className="resize-none rounded-xl border border-line bg-card px-3 py-2 outline-none focus:border-ink-soft"
          />
        </div>

        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            name="is_rewatch"
            defaultChecked={entry.is_rewatch}
            className="h-5 w-5 accent-[#3E3A4F]"
          />
          Daha önce izlemiştim (tekrar izleme)
        </label>

        {state.error && (
          <p role="alert" className="font-hand text-xl text-rose-ink">
            {state.error}
          </p>
        )}

        <div className="flex gap-3">
          <Link
            href="/admin"
            className="flex h-13 flex-1 items-center justify-center rounded-2xl border border-line bg-card font-bold"
          >
            Vazgeç
          </Link>
          <button
            type="submit"
            disabled={pending}
            className="h-13 flex-[2] rounded-2xl bg-ink font-bold text-paper hover:opacity-90 disabled:opacity-60"
          >
            {pending ? "Kaydediliyor…" : "Değişiklikleri kaydet"}
          </button>
        </div>
      </form>

      <DeleteEntry id={entry.id} />
    </div>
  );
}

/** Two-step delete: the first tap only asks */
function DeleteEntry({ id }: { id: number }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <section className="rounded-2xl border border-dashed border-[#E79AAE] p-4">
      {confirming ? (
        <form action={deleteEntry} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="id" value={id} />
          <p className="flex-1 text-sm">Bu kayıt ve özel notu kalıcı olarak silinecek. Emin misin?</p>
          <button type="button" onClick={() => setConfirming(false)} className="h-10 rounded-full px-4 text-sm font-bold">
            Vazgeç
          </button>
          <button type="submit" className="h-10 rounded-full bg-rose-ink px-4 text-sm font-bold text-paper">
            Evet, sil
          </button>
        </form>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className="text-sm font-bold text-rose-ink">
          Bu kaydı sil
        </button>
      )}
    </section>
  );
}
