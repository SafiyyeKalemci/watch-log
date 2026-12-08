"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin", label: "Kayıtlar", exact: true },
  { href: "/admin/shows", label: "Diziler", exact: false },
  { href: "/admin/watchlist", label: "Listem", exact: false },
  { href: "/admin/suggestions", label: "Öneriler", exact: false },
  { href: "/admin/activity", label: "Günlük", exact: false },
] as const;

/** Tabs for the admin area; highlights the current one */
export function AdminTabs({ unread = 0 }: { unread?: number }) {
  const pathname = usePathname();
  return (
    <>
      {TABS.map((t) => {
        const active = t.exact ? pathname === t.href : pathname.startsWith(t.href);
        const badge = t.href === "/admin/suggestions" && unread > 0 ? unread : null;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-bold ${
              active ? "bg-card text-ink shadow-[0_0_0_1px_var(--color-line)]" : "text-ink-soft hover:text-ink"
            }`}
          >
            {t.label}
            {badge && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-ink px-1.5 text-[11px] text-paper">
                {badge}
                <span className="sr-only"> okunmamış</span>
              </span>
            )}
          </Link>
        );
      })}
    </>
  );
}
