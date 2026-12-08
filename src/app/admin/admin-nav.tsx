"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin", label: "Kayıtlar", exact: true },
  { href: "/admin/shows", label: "Diziler", exact: false },
  { href: "/admin/watchlist", label: "Listem", exact: false },
] as const;

/** Tabs for the admin area; highlights the current one */
export function AdminTabs() {
  const pathname = usePathname();
  return (
    <>
      {TABS.map((t) => {
        const active = t.exact ? pathname === t.href : pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`flex h-10 items-center rounded-full px-4 text-sm font-bold ${
              active ? "bg-card text-ink shadow-[0_0_0_1px_var(--color-line)]" : "text-ink-soft hover:text-ink"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </>
  );
}
