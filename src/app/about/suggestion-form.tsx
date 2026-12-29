"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { SUGGESTION_MAX } from "@/lib/suggestion";
import { sendSuggestion, type SuggestionState } from "./actions";

const initialState: SuggestionState = { status: "idle", message: null };

const inputClass =
  "h-11 rounded-xl border border-line bg-card px-3 outline-none focus:border-ink-soft focus:ring-2 focus:ring-[#BFA9E6]";

export function SuggestionForm() {
  const [state, formAction, pending] = useActionState(sendSuggestion, initialState);
  const [kind, setKind] = useState<"watch" | "site">("watch");
  const [length, setLength] = useState(0);
  // When the form appeared; read only in event handlers (never while rendering)
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = Date.now();
  }, []);

  if (state.status === "sent") {
    return (
      <p role="status" className="font-hand text-3xl text-[#2F5A3E]">
        teşekkürler, önerin deftere not alındı
      </p>
    );
  }

  return (
    <form
      action={(formData) => {
        formData.set("elapsed_ms", String(Date.now() - shownAt.current));
        formAction(formData);
      }}
      className="flex flex-col gap-4"
    >
      <input type="hidden" name="kind" value={kind} />

      <fieldset>
        <legend className="mb-2 text-sm font-bold">Ne hakkında?</legend>
        <div className="flex rounded-full bg-[#EAE2D4] p-[3px] sm:w-fit">
          {(
            [
              ["watch", "İzlemem için bir öneri"],
              ["site", "Site hakkında"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={kind === value}
              onClick={() => setKind(value)}
              className={`flex-1 rounded-full px-4 py-2 text-[13px] font-bold sm:flex-none ${
                kind === value ? "bg-ink text-paper" : "text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1.5 text-sm font-bold">
        <span className="flex items-baseline justify-between gap-2">
          {kind === "watch" ? "Ne izlemeliyim, neden?" : "Ne eklenebilir, ne daha iyi olabilir?"}
          <span className="shrink-0 text-xs font-normal text-ink-soft" aria-live="polite">
            {length} / {SUGGESTION_MAX}
          </span>
        </span>
        <textarea
          name="message"
          required
          minLength={3}
          maxLength={SUGGESTION_MAX}
          onChange={(e) => setLength(e.target.value.length)}
          rows={4}
          className="resize-none rounded-xl border border-line bg-card px-3 py-2 font-hand text-2xl leading-[30px] font-normal outline-none [background-image:repeating-linear-gradient(transparent_0_29px,#EAE1D2_29px_30px)] focus:border-ink-soft"
        />
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-bold sm:max-w-xs">
        <span>
          Adın <span className="font-normal text-ink-soft">(isteğe bağlı)</span>
        </span>
        <input name="name" maxLength={60} autoComplete="name" className={`${inputClass} font-normal`} />
      </label>

      {/* Honeypot: hidden from people and screen readers; bots fill it in */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <p className="text-xs text-ink-soft">
        Önerileri sadece ben görüyorum; sitede yayınlanmıyor.
      </p>

      {state.status === "error" && state.message && (
        <p role="alert" className="font-hand text-xl text-rose-ink">
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-2xl bg-ink px-6 font-bold text-paper hover:opacity-90 disabled:opacity-60 sm:w-fit"
      >
        {pending ? "Gönderiliyor…" : "Öneriyi gönder"}
      </button>
    </form>
  );
}
