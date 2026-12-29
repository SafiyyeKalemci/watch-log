import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./actions";
import { AdminTabs } from "./admin-nav";

/** Every /admin page: a small toolbar under the site header */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-5 pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#EAE2D4] p-1.5">
        {/* Phones: one row of tabs that scrolls sideways; wider screens: they wrap */}
        <nav
          aria-label="Yönetim menüsü"
          className="-mx-1.5 flex w-[calc(100%+0.75rem)] gap-1 overflow-x-auto px-1.5 [scrollbar-width:none] sm:mx-0 sm:w-auto sm:flex-wrap sm:overflow-visible sm:px-0"
        >
          <Suspense fallback={null}>
            <TabsWithUnread />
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

/** The admin tabs, with the number of unread suggestions on "Öneriler" */
async function TabsWithUnread() {
  const supabase = await createClient();
  const { count } = await supabase
    .from("suggestions")
    .select("id", { count: "exact", head: true })
    .eq("is_read", false);
  return <AdminTabs unread={count ?? 0} />;
}
