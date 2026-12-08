import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "./actions";
import { AdminTabs } from "./admin-nav";

/** Every /admin page: a small toolbar under the site header */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-5 pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#EAE2D4] p-1.5">
        <nav aria-label="Yönetim menüsü" className="flex gap-1">
          <Suspense fallback={null}>
            <AdminTabs />
          </Suspense>
        </nav>
        <div className="flex items-center gap-1">
          <Link
            href="/admin/new"
            className="flex h-10 items-center rounded-full bg-ink px-4 text-sm font-bold text-paper hover:opacity-90"
          >
            + Yeni kayıt
          </Link>
          <form action={signOut}>
            <button type="submit" className="h-10 rounded-full px-4 text-sm font-bold text-ink-soft hover:text-ink">
              Çıkış
            </button>
          </form>
        </div>
      </div>
      {children}
    </main>
  );
}
