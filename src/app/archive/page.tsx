import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";
import { PageShell } from "@/components/page-shell";

export const metadata: Metadata = { title: "Arşiv · watch-log" };

export default function ArchivePage() {
  return (
    <PageShell>
      <ComingSoon
        kicker="arşiv"
        title="Bütün defter"
        description="İzlediğim bütün filmler ve diziler, afişleriyle tek bir yerde."
        tape="#CDE8D5"
        items={[
          "Film ve dizi ayrımıyla afiş ızgarası",
          "Duyguya, türe ve yıla göre filtreleme",
          "Her yapımın kendi sayfasına bağlantı",
        ]}
      />
    </PageShell>
  );
}
