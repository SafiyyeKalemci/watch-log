import type { Metadata } from "next";
import { Suspense } from "react";
import { EntryForm } from "./entry-form";

export const metadata: Metadata = { title: "Yeni kayıt · watch-log" };

export default function NewEntryPage() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <h1 className="font-serif text-3xl">Yeni kayıt</h1>
      {/* The form reads ?type=&id= to open a series directly */}
      <Suspense fallback={<p className="text-ink-soft">Form açılıyor…</p>}>
        <EntryForm />
      </Suspense>
    </div>
  );
}
