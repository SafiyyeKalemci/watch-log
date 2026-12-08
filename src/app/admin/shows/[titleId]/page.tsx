import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { getShows } from "@/lib/data/shows";
import { createClient } from "@/lib/supabase/server";
import { ShowForm } from "./show-form";

export const metadata: Metadata = { title: "Dizi · watch-log" };

export default function ShowPage({ params, searchParams }: PageProps<"/admin/shows/[titleId]">) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <Suspense fallback={<p className="text-ink-soft">Dizi açılıyor…</p>}>
        <Show params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Show({
  params,
  searchParams,
}: {
  params: Promise<{ titleId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ titleId }, query] = await Promise.all([params, searchParams]);
  const id = Number(titleId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login");

  const show = (await getShows(supabase)).find((s) => s.titleId === id);
  if (!show) notFound();

  return <ShowForm show={show} justFinished={query.finished === "1"} />;
}
