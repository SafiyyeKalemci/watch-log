"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Defter" },
  { href: "/moods", label: "Duygular" },
  { href: "/archive", label: "Arşiv" },
  { href: "/summaries", label: "Özetler" },
  { href: "/about", label: "Hakkında" },
] as const;

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function Links({ pathname }: { pathname: string | null }) {
  return (
    <>
      {LINKS.map(({ href, label }) => {
        const active = pathname !== null && isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "border-b-2 border-[#F5C6D1] pb-0.5 text-ink"
                : "pb-0.5 text-ink-soft hover:text-ink"
            }
          >
            {label}
          </Link>
        );
      })}
    </>
  );
}

/** Main menu; highlights the page you're on */
export function NavLinks() {
  return <Links pathname={usePathname()} />;
}

/** Same links without a highlight, shown while the page streams in */
export function NavLinksFallback() {
  return <Links pathname={null} />;
}
