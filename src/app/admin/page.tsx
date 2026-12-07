import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { MOODS } from "@/lib/moods";
import { signOut } from "./actions";

export const metadata: Metadata = { title: "Yönetim · watch-log" };

export default function AdminPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-12">
      <header className="flex flex-wrap items-baseline justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <Link href="/" className="font-serif text-3xl tracking-tight">
            watch-log
          </Link>
          <span className="font-hand text-2xl text-rose-ink">yönetim</span>
        </div>
        <form action={signOut}>
          <button
            type="submit"
            className="h-11 rounded-xl border border-line bg-card px-4 text-sm font-bold hover:border-ink-soft"
          >
            Çıkış yap
          </button>
        </form>
      </header>

      <section className="paper-dots relative rounded-2xl border border-line p-8">
        <span aria-hidden className="washi -top-2.5 left-10 w-28 -rotate-3 bg-[#D6C8EE]" />
        <Suspense fallback={<p className="text-ink-soft">Defter açılıyor…</p>}>
          <Welcome />
        </Suspense>

        <p className="mt-6 text-sm font-bold">Duygu paleti</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {MOODS.map((m) => (
            <span
              key={m.key}
              className="rounded-full px-3 py-1 text-sm font-bold"
              style={{ background: m.bg, color: m.fg }}
            >
              {m.label}
            </span>
          ))}
        </div>
      </section>
    </main>
  );
}

async function Welcome() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  // proxy.ts already guards this route; this is a second layer
  if (!data?.claims) redirect("/login");

  return (
    <>
      <h1 className="font-serif text-3xl">Hoş geldin</h1>
      <p className="mt-1 text-ink-soft">{data.claims.email as string}</p>
      <p className="mt-4 font-hand text-2xl">
        kayıt ekleme formu yakında burada olacak
      </p>
    </>
  );
}
