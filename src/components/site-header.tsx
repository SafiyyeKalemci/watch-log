import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { NavLinks, NavLinksFallback } from "./nav-links";

/** The same header on every page */
export function SiteHeader() {
  return (
    <header className="relative mx-auto flex w-full max-w-5xl items-center justify-between gap-x-6 gap-y-3 px-5 pt-7">
      {/* Tablets: "seyir defteri" sits under the name so the menu fits on one line; wide screens: beside it */}
      <Link
        href="/"
        className="flex shrink-0 items-baseline gap-3 md:max-lg:flex-col md:max-lg:items-start md:max-lg:gap-0"
      >
        <span className="whitespace-nowrap font-serif text-3xl tracking-tight">watch-log</span>
        <span className="hidden whitespace-nowrap font-hand text-2xl text-rose-ink min-[420px]:inline md:max-lg:-mt-1 md:max-lg:leading-none">
          seyir defteri
        </span>
      </Link>
      <nav aria-label="Ana menü" className="flex items-center gap-x-3 gap-y-2 text-[15px] font-semibold lg:gap-x-5">
        <Suspense fallback={<NavLinksFallback />}>
          <NavLinks />
        </Suspense>
        <Suspense fallback={null}>
          <AdminLink />
        </Suspense>
      </nav>
    </header>
  );
}

/** Only the signed-in owner sees the way into the admin area */
async function AdminLink() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return null;
  return (
    <Link href="/admin" className="rounded-full bg-ink px-3 py-1 text-sm text-paper hover:opacity-90">
      Yönetim
    </Link>
  );
}
