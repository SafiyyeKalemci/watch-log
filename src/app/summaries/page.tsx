import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageShell } from "@/components/page-shell";
import { SITE_TIMEZONE } from "@/lib/config";
import { todayIn } from "@/lib/dates";

export const metadata: Metadata = { title: "Özetler · watch-log" };

/** /summaries opens on this month's page */
export default function SummariesPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="font-hand text-2xl text-ink-soft">sayfa açılıyor…</p>}>
        <ThisMonth />
      </Suspense>
    </PageShell>
  );
}

async function ThisMonth(): Promise<never> {
  await connection();
  redirect(`/summaries/${todayIn(SITE_TIMEZONE).slice(0, 7)}`);
}
