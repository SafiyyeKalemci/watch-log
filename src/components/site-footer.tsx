import Link from "next/link";

const REPO_URL = "https://github.com/SafiyyeKalemci/watch-log";

export function SiteFooter() {
  return (
    <footer className="mx-auto mt-auto w-full max-w-5xl px-5 pb-8 pt-12">
      <div className="flex flex-wrap justify-between gap-3 border-t border-line pt-4 text-[13px] text-ink-soft">
        <span>watch-log · Next.js ve Supabase ile yapıldı · film verileri TMDB&apos;den</span>
        <span className="flex gap-3">
          <a href={REPO_URL} className="hover:text-ink">GitHub</a>
          <span aria-hidden>·</span>
          <Link href="/login" className="hover:text-ink">giriş</Link>
        </span>
      </div>
    </footer>
  );
}
