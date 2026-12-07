import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

// Geçici ana sayfa: Supabase bağlantısını ve güvenlik kurallarını test eder.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">watch-log</h1>
        <p className="mt-2 text-zinc-500">Film ve dizi günlüğü · yapım aşamasında</p>
      </div>

      <Suspense fallback={<p className="text-zinc-500">Veritabanı kontrol ediliyor…</p>}>
        <DatabaseStatus />
      </Suspense>
    </main>
  );
}

const TABLES = ["titles", "shows", "watch_entries", "private_notes"] as const;

async function DatabaseStatus() {
  const supabase = await createClient();

  const [{ data: claims }, ...results] = await Promise.all([
    supabase.auth.getClaims(),
    ...TABLES.map(async (table) => {
      // head:true yerine limit(0): hata olursa mesajı da gelsin
      const { count, error, status } = await supabase
        .from(table)
        .select("*", { count: "exact" })
        .limit(0);
      return {
        table,
        count,
        code: error?.code,
        error: error ? `HTTP ${status} · ${error.code ?? ""} ${error.message}` : null,
      };
    }),
  ]);

  const isVisitor = !claims?.claims;
  // Ziyaretçinin özel notlara erişememesi bir hata değil, beklenen davranış
  const isExpected = (r: (typeof results)[number]) =>
    isVisitor && r.table === "private_notes" && r.code === "42501";
  const allOk = results.every((r) => !r.error || isExpected(r));

  return (
    <section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
      <h2 className="font-medium">
        {allOk ? "✅ Supabase bağlantısı çalışıyor" : "❌ Bağlantıda sorun var"}
      </h2>
      <p className="mt-1 text-sm text-zinc-500">
        Oturum: {!isVisitor ? "giriş yapıldı" : "giriş yapılmadı (ziyaretçi)"}
      </p>
      <ul className="mt-4 space-y-1 font-mono text-sm">
        {results.map((r) => (
          <li key={r.table}>
            {isExpected(r)
              ? `🔒 ${r.table}: ziyaretçiye kapalı (beklenen)`
              : `${r.error ? "✗" : "✓"} ${r.table}: ${r.error ?? `${r.count} kayıt`}`}
          </li>
        ))}
      </ul>
    </section>
  );
}
