"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { MOODS, type MoodKey } from "@/lib/moods";
import {
  addTitleToList,
  createList,
  deleteList,
  updateList,
  type ListState,
} from "./actions";

const initial: ListState = { error: null };

const inputClass =
  "h-10 w-full rounded-xl border border-line bg-card px-3 text-sm outline-none focus:border-ink-soft focus:ring-2 focus:ring-[#BFA9E6]";

export type EditableList = {
  id: number;
  name: string;
  description: string | null;
  color: MoodKey | null;
  is_public: boolean;
  is_default: boolean;
};

/**
 * Name, description, color and who can see it. With no list it's the "new list" form;
 * the general list only gets description and color.
 */
export function ListSettings({ list }: { list: EditableList | null }) {
  const creating = list === null;
  const [state, action, pending] = useActionState(
    creating ? createList : updateList,
    initial,
  );
  const [color, setColor] = useState<MoodKey | null>(list?.color ?? null);
  const [isPublic, setIsPublic] = useState(list?.is_public ?? true);
  const isDefault = list?.is_default ?? false;

  return (
    <form action={action} className="flex flex-col gap-4">
      {list && <input type="hidden" name="id" value={list.id} />}
      <input type="hidden" name="color" value={color ?? ""} />
      {!isDefault && (
        <input type="hidden" name="is_public" value={String(isPublic)} />
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-bold">
          Ad
          {isDefault ? (
            <span className="flex h-10 items-center text-sm font-normal text-ink-soft">
              {list?.name} (genel liste, adı değişmez)
            </span>
          ) : (
            <input
              name="name"
              required
              maxLength={60}
              autoFocus={creating}
              defaultValue={list?.name ?? ""}
              placeholder="örn. Üzgünken izlenecekler"
              className={`${inputClass} font-normal`}
            />
          )}
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-bold">
          <span>
            Kısa açıklama{" "}
            <span className="font-normal text-ink-soft">(isteğe bağlı)</span>
          </span>
          <input
            name="description"
            maxLength={160}
            defaultValue={list?.description ?? ""}
            placeholder="bu liste ne için?"
            className={`${inputClass} font-normal`}
          />
        </label>
      </div>

      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <fieldset>
          <legend className="mb-1.5 text-sm font-bold">Renk</legend>
          <div className="flex flex-wrap gap-2">
            {[null, ...MOODS.map((m) => m.key)].map((key) => {
              const mood = MOODS.find((m) => m.key === key);
              const active = color === key;
              return (
                <button
                  key={key ?? "none"}
                  type="button"
                  onClick={() => setColor(key)}
                  aria-pressed={active}
                  aria-label={mood ? mood.label : "renksiz"}
                  title={mood ? mood.label : "renksiz"}
                  className="h-7 w-7 rounded-full border border-line"
                  style={{
                    background: mood?.bg ?? "#FFFDF8",
                    outline: active
                      ? `2px solid ${mood?.fg ?? "#3E3A4F"}`
                      : undefined,
                    outlineOffset: 2,
                  }}
                />
              );
            })}
          </div>
        </fieldset>

        {!isDefault && (
          <fieldset>
            <legend className="mb-1.5 text-sm font-bold">Kimler görsün?</legend>
            <div className="flex rounded-full bg-[#EAE2D4] p-[3px]">
              {[
                [true, "Herkes"],
                [false, "🔒 Yalnızca ben"],
              ].map(([value, label]) => (
                <button
                  key={String(value)}
                  type="button"
                  aria-pressed={isPublic === value}
                  onClick={() => setIsPublic(value as boolean)}
                  className={`rounded-full px-3.5 py-1.5 text-[13px] font-bold ${
                    isPublic === value
                      ? "bg-ink text-paper"
                      : "text-ink hover:text-ink-soft"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={pending}
            className="h-10 rounded-xl bg-ink px-4 text-sm font-bold text-paper hover:opacity-90 disabled:opacity-60"
          >
            {creating
              ? pending
                ? "Oluşturuluyor…"
                : "Oluştur"
              : pending
                ? "Kaydediliyor…"
                : "Kaydet"}
          </button>
          {creating && (
            <Link
              href="/admin/watchlist"
              className="flex h-10 items-center px-2 text-sm font-bold text-ink-soft hover:text-ink"
            >
              Vazgeç
            </Link>
          )}
        </div>
        {state.saved && !pending && (
          <span className="font-hand text-xl text-[#2F5A3E]">kaydedildi</span>
        )}
      </div>
      {state.error && (
        <p className="font-hand text-xl text-rose-ink">{state.error}</p>
      )}
    </form>
  );
}

/** Two-step delete: the first tap only asks */
export function DeleteList({
  id,
  name,
  count,
}: {
  id: number;
  name: string;
  count: number;
}) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="text-sm font-bold text-rose-ink"
      >
        Listeyi sil
      </button>
    );
  }
  return (
    <form action={deleteList} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="id" value={id} />
      <p className="text-sm">
        “{name}” ve içindeki {count} yapım silinecek. Yapımlar diğer
        listelerinde kalır. Emin misin?
      </p>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="h-9 px-3 text-sm font-bold"
      >
        Vazgeç
      </button>
      <button
        type="submit"
        className="h-9 rounded-full bg-rose-ink px-4 text-sm font-bold text-paper"
      >
        Evet, sil
      </button>
    </form>
  );
}

/** "+ liste": puts the title on one more list */
export function AddToList({
  titleId,
  lists,
}: {
  titleId: number;
  lists: { id: number; name: string }[];
}) {
  if (lists.length === 0) return null;
  return (
    <form action={addTitleToList}>
      <input type="hidden" name="title_id" value={titleId} />
      <label>
        <span className="sr-only">Başka bir listeye ekle</span>
        <select
          name="list_id"
          defaultValue=""
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
          className="h-7 cursor-pointer rounded-full border border-dashed border-ink-soft/50 bg-transparent px-2 text-xs font-bold text-ink-soft hover:border-ink-soft"
        >
          <option value="" disabled>
            + liste
          </option>
          {lists.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </label>
    </form>
  );
}
