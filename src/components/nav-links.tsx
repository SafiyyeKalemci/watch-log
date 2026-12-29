"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const LINKS = [
  { href: "/", label: "Defter" },
  { href: "/moods", label: "Duygular" },
  { href: "/archive", label: "Arşiv" },
  { href: "/watchlist", label: "İzlenecekler" },
  { href: "/summaries", label: "Özetler" },
  { href: "/about", label: "Hakkında" },
] as const;

function isActive(pathname: string | null, href: string) {
  if (pathname === null) return false;
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
    </svg>
  );
}

/**
 * Main menu. Inline on wider screens; behind a hamburger button on phones.
 * Highlights the page you're on.
 */
function Menu({ pathname }: { pathname: string | null }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="hidden flex-wrap items-baseline gap-x-3.5 gap-y-2 md:flex lg:gap-x-5">
        {LINKS.map(({ href, label }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={
                active ? "border-b-2 border-[#EFA7B9] pb-0.5 text-ink" : "pb-0.5 text-ink-soft hover:text-ink"
              }
            >
              {label}
            </Link>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? "Menüyü kapat" : "Menüyü aç"}
        className="order-last flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-card md:hidden"
      >
        <MenuIcon open={open} />
      </button>

      {open && (
        <div
          id="mobile-menu"
          className="absolute inset-x-5 top-full z-30 mt-2 flex flex-col rounded-2xl border border-line bg-paper p-2 shadow-[0_8px_24px_rgba(62,58,79,0.12)] md:hidden"
        >
          {LINKS.map(({ href, label }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`rounded-xl px-4 py-3 text-base ${active ? "bg-desk font-bold text-ink" : "text-ink-soft"}`}
              >
                {label}
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}

export function NavLinks() {
  return <Menu pathname={usePathname()} />;
}

/** Same menu without a highlight, shown while the page streams in (no hooks here) */
export function NavLinksFallback() {
  return <Menu pathname={null} />;
}
