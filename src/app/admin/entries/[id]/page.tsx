import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getTitleDetails, type Season } from "@/lib/tmdb";
import { EditEntryForm, type EditableEntry } from "./edit-form";
import { logError } from "@/lib/log";

export const metadata: Metadata = { title: "Kaydı düzenle · watch-log" };

export default function EditEntryPage({ params }: PageProps<"/admin/entries/[id]">) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <h1 className="font-serif text-3xl">Kaydı düzenle</h1>
      <Suspense fallback={<p className="text-ink-soft">Kayıt açılıyor…</p>}>
        <EditEntry params={params} />
      </Suspense>
    </div>
  );
}

type Row = Omit<EditableEntry, "privateNote"> & {
  private_notes: { note: string } | { note: string }[] | null;
};

async function EditEntry({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entryId = Number(id);
  if (!Number.isInteger(entryId) || entryId <= 0) notFound();

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login");

  const { data } = await supabase
    .from("watch_entries")
    .select(
      "id, kind, season, episode, watched_at, rating, mood, note, is_rewatch, at_cinema, cinema_name, titles(type, tmdb_id, title, poster_path, year), private_notes(note)",
    )
    .eq("id", entryId)
    .maybeSingle();
  if (!data) notFound();

  const row = data as unknown as Row;
  const note = Array.isArray(row.private_notes) ? row.private_notes[0] : row.private_notes;
  const entry: EditableEntry = { ...row, privateNote: note?.note ?? null };

  let seasons: Season[] = [];
  if (entry.titles.type === "tv") {
    try {
      seasons = (await getTitleDetails("tv", entry.titles.tmdb_id)).seasons;
    } catch (error) {
      logError("entries", error);
    }
  }

  return <EditEntryForm entry={entry} seasons={seasons} />;
}
