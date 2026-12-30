import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageShell } from "@/components/page-shell";
import { getCounts } from "@/lib/data/counts";
import { MOODS } from "@/lib/moods";
import { SuggestionForm } from "./suggestion-form";
import { logError } from "@/lib/log";

export const metadata: Metadata = { title: "Hakkında · watch-log" };

const REPO_URL = "https://github.com/SafiyyeKalemci/watch-log";

export default function AboutPage() {
  return (
    <PageShell>
      <article className="paper-dots relative rounded-2xl border border-line px-6 pb-10 pt-10 sm:px-12">
        <span
          aria-hidden
          className="washi -top-2.5 left-10 w-28 -rotate-3 bg-[#BFA9E6]"
        />
        <span
          aria-hidden
          className="washi -top-2 right-14 w-20 rotate-[4deg] bg-[#9EC3EA]"
        />

        <div className="mx-auto flex max-w-2xl flex-col gap-10">
          <header>
            <p className="font-hand text-2xl text-ink-soft">hakkında</p>
            <h1 className="font-serif text-4xl tracking-tight">
              Bu defter neden var?
            </h1>
            <Suspense fallback={<p className="mt-3 h-7" />}>
              <Counter />
            </Suspense>
          </header>

          <section className="flex flex-col gap-4 text-lg leading-relaxed">
            <p>
              Merhaba ben Safiyye. Film ve dizi izlemeyi severim. Neredeyse her
              gün bir bölüm dizi izliyorum, sinemaya gitmeyi de seviyorum. Bir
              süre izlediklerimi bir deftere yazmayı düşündüm. Sonra hazır
              uygulamaları denedim ama hiçbirine alışamadım; ya diziler ikinci
              plandaydı ya da her şey puana indirgeniyordu. Ben bir filmin bende
              ne bıraktığını hatırlamak istiyordum. Sonunda kendi defterimi
              yapmaya karar verdim.
            </p>
          </section>

          <section className="flex flex-col gap-4 text-lg leading-relaxed">
            <h2 className="font-serif text-2xl">
              Neden &ldquo;seyir defteri&rdquo;?
            </h2>
            <p>
              &ldquo;Seyir&rdquo; hem seyretmek, yani izlemek demek, hem de bir
              yolculuğun rotası. Gemilerde tutulan kayıt defterine de seyir
              defteri denir; İngilizcesi <i>logbook</i>. Bu sitenin adı da
              watch-log. Burada izlediklerimin kaydını tutuyorum ama aslında
              aylar boyunca hangi hikâyelerden geçtiğimin, hangi duygulara
              uğradığımın rotası bu.
            </p>
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="font-serif text-2xl">On iki duygu</h2>
            <p className="text-lg leading-relaxed">
              Her film ya da sezon bende bir duygu bırakıyor. Bu defterde
              puanların yanında o duyguyu da not ediyorum. Duygu haritası, ay
              sayfaları ve yapım sayfalarındaki renkler hep buradan geliyor.
            </p>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {MOODS.map((m) => (
                <li
                  key={m.key}
                  className="rounded-xl px-4 py-3"
                  style={{ background: m.bg, color: m.fg }}
                >
                  <p className="font-serif text-xl">{m.label}</p>
                  <p className="text-sm leading-snug">{m.meaning}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="flex flex-col gap-4 text-lg leading-relaxed">
            <h2 className="font-serif text-2xl">Nasıl yapıldı?</h2>
            <p>
              Bu defteri Next.js, TypeScript ve Supabase ile yaptım. Film ve
              dizi bilgileri TMDB&apos;den geliyor. Kaynak kodu{" "}
              <a
                href={REPO_URL}
                className="font-bold text-rose-ink underline-offset-4 hover:underline"
              >
                GitHub&apos;da
              </a>{" "}
              açık.
            </p>
            <p className="font-hand text-3xl text-rose-ink">Safiyye Kalemci</p>
          </section>

          <section
            id="oneri"
            className="relative scroll-mt-8 rounded-2xl border border-line bg-paper px-5 py-7 sm:px-8"
          >
            <span
              aria-hidden
              className="washi -top-2.5 left-8 w-24 -rotate-2 bg-[#F6CB7E]"
            />
            <h2 className="font-serif text-2xl">Bir önerin mi var?</h2>
            <p className="mb-5 mt-1 leading-relaxed text-ink-soft">
              Sence izlemem gereken bir film ya da dizi varsa, ya da bu site
              hakkında bir fikrin varsa yaz. Önerilere her zaman açığım. Adını
              yazmak zorunda değilsin.
            </p>
            <SuggestionForm />
          </section>
        </div>
      </article>
    </PageShell>
  );
}

/** "şu ana kadar 23 film, 12 sezon (142 bölüm)" */
async function Counter() {
  await connection();
  let counts;
  try {
    counts = await getCounts();
  } catch (error) {
    logError("about", error);
    return null;
  }
  if (counts.films + counts.seasons === 0) return null;
  return (
    <p className="mt-3 font-hand text-2xl text-ink-soft">
      şu ana kadar {counts.films} film, {counts.seasons} sezon
      {counts.episodes > 0 ? ` (${counts.episodes} bölüm)` : ""}
    </p>
  );
}
