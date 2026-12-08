"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Poster } from "@/components/poster";
import { StarPicker } from "@/components/star-picker";
import type { ShowSummary } from "@/lib/data/shows";
import { SHOW_STATUSES, type ShowStatus } from "@/lib/show-status";
import { updateShow, type ShowFormState } from "../actions";

const initialState: ShowFormState = { error: null };

function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function ShowForm({ show, justFinished }: { show: ShowSummary; justFinished: boolean }) {
  const [state, formAction, pending] = useActionState(updateShow, initialState);
  const [status, setStatus] = useState<ShowStatus>(
    justFinished ? "completed" : (show.status as ShowStatus),
  );

  function submit(formData: FormData) {
    formData.set("today", localToday());
    formAction(formData);
  }

  return (
    <form action={submit} className="flex flex-col gap-6">
      <input type="hidden" name="title_id" value={show.titleId} />
      <input type="hidden" name="status" value={status} />

      {justFinished && (
        <div className="relative rounded-2xl border-[1.5px] border-dashed border-[#86C29A] bg-card p-5">
          <span aria-hidden className="washi -top-2.5 left-8 w-24 -rotate-3 bg-[#CDE8D5]" />
          <p className="font-hand text-3xl text-[#2F5A3E]">son bölümü de izledin!</p>
          <p className="mt-1 text-sm">Durumu &ldquo;bitti&rdquo; olarak seçtim. İstersen genel bir puan ver ve kaydet.</p>
        </div>
      )}

      <div className="flex items-center gap-4">
        <Poster path={show.posterPath} title={show.title} width={64} />
        <div>
          <h1 className="font-serif text-3xl">{show.title}</h1>
          <p className="text-sm text-ink-soft">
            {show.watchedEpisodes}
            {show.totalEpisodes ? ` / ${show.totalEpisodes}` : ""} bölüm izlendi
          </p>
        </div>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-bold">Durum</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SHOW_STATUSES.map((s) => (
            <button
              key={s.key}
              type="button"
              aria-pressed={status === s.key}
              onClick={() => setStatus(s.key)}
              className={`h-11 rounded-xl text-sm font-bold ${
                status === s.key ? "bg-ink text-paper" : "border border-line bg-card"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold">
          Genel puan <span className="font-normal text-ink-soft">(dizinin tamamı için)</span>
        </p>
        <StarPicker name="rating" defaultValue={show.rating ?? 0} />
      </div>

      {state.error && (
        <p role="alert" className="font-hand text-xl text-rose-ink">
          {state.error}
        </p>
      )}

      <div className="flex gap-3">
        <Link
          href="/admin/shows"
          className="flex h-13 flex-1 items-center justify-center rounded-2xl border border-line bg-card font-bold"
        >
          Vazgeç
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="h-13 flex-[2] rounded-2xl bg-ink font-bold text-paper hover:opacity-90 disabled:opacity-60"
        >
          {pending ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </div>
    </form>
  );
}
