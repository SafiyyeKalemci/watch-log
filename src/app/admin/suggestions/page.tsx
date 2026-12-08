import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { shortDateOfTimestamp } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { deleteSuggestion, toggleRead } from "./actions";
import { logError } from "@/lib/log";

export const metadata: Metadata = { title: "Öneriler · watch-log" };

type Suggestion = {
  id: number;
  kind: "watch" | "site";
  message: string;
  name: string | null;
  contact: string | null;
  is_read: boolean;
  created_at: string;
};

export default function SuggestionsPage() {
  return (
    <section className="paper-dots relative rounded-2xl border border-line p-6 sm:p-8">
      <span aria-hidden className="washi -top-2.5 left-10 w-28 -rotate-3 bg-[#CDE8D5]" />
      <h1 className="mb-1 font-serif text-3xl">Öneriler</h1>
      <p className="mb-6 text-sm text-ink-soft">Hakkında sayfasındaki formdan gelenler. Sadece sen görüyorsun.</p>
      <Suspense fallback={<p className="text-ink-soft">Öneriler açılıyor…</p>}>
        <Inbox />
      </Suspense>
    </section>
  );
}

async function Inbox() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login");

  const { data, error } = await supabase
    .from("suggestions")
    .select("id, kind, message, name, contact, is_read, created_at")
    .order("is_read", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) {
    logError("suggestions", error);
    return <p className="font-hand text-xl text-rose-ink">Öneriler yüklenemedi.</p>;
  }

  const items = (data ?? []) as Suggestion[];
  if (items.length === 0) {
    return <p className="font-hand text-2xl text-ink-soft">henüz öneri yok</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {items.map((s) => (
        <li
          key={s.id}
          className={`rounded-xl border px-4 py-3.5 ${
            s.is_read ? "border-line bg-paper/70" : "border-[#86C29A] bg-card"
          }`}
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
            {!s.is_read && (
              <span className="rounded-full bg-[#CDE8D5] px-2 py-0.5 font-bold text-[#2F5A3E]">yeni</span>
            )}
            <span className="font-bold">{s.kind === "watch" ? "izleme önerisi" : "site hakkında"}</span>
            <span>{shortDateOfTimestamp(s.created_at)}</span>
            <span>{s.name ?? "anonim"}</span>
            {s.contact && <span className="font-semibold text-ink">{s.contact}</span>}
          </div>
          <p className={`mt-1.5 whitespace-pre-line font-hand text-2xl leading-snug ${s.is_read ? "text-ink-soft" : ""}`}>
            {s.message}
          </p>
          <div className="mt-2 flex gap-1">
            <form action={toggleRead}>
              <input type="hidden" name="id" value={s.id} />
              <input type="hidden" name="is_read" value={String(s.is_read)} />
              <button type="submit" className="h-9 rounded-lg px-2.5 text-sm font-bold text-ink-soft hover:bg-desk hover:text-ink">
                {s.is_read ? "Okunmadı yap" : "Okundu"}
              </button>
            </form>
            <form action={deleteSuggestion}>
              <input type="hidden" name="id" value={s.id} />
              <button type="submit" className="h-9 rounded-lg px-2.5 text-sm font-bold text-ink-soft hover:bg-desk hover:text-rose-ink">
                Sil
              </button>
            </form>
          </div>
        </li>
      ))}
    </ul>
  );
}
