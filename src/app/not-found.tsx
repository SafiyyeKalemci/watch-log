import Link from "next/link";
import { PageShell } from "@/components/page-shell";

export default function NotFound() {
  return (
    <PageShell narrow>
      <section className="paper-dots relative rounded-2xl border border-line px-8 py-12 text-center">
        <span aria-hidden className="washi -top-2.5 left-1/2 w-28 -translate-x-1/2 -rotate-2 bg-[#C9D9D6]" />
        <p className="font-hand text-3xl text-ink-soft">bu sayfa defterde yok</p>
        <h1 className="mt-2 font-serif text-5xl">404</h1>
        <p className="mt-4 text-ink-soft">Adres yanlış yazılmış ya da sayfa taşınmış olabilir.</p>
        <Link href="/" className="mt-6 inline-block font-bold text-rose-ink">
          Deftere dön →
        </Link>
      </section>
    </PageShell>
  );
}
