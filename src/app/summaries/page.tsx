import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";
import { PageShell } from "@/components/page-shell";

export const metadata: Metadata = { title: "Özetler · watch-log" };

export default function SummariesPage() {
  return (
    <PageShell>
      <ComingSoon
        kicker="özetler"
        title="Ayın ve yılın sayfaları"
        description="Her ay ve her yıl, ne izlediğimin ve nasıl hissettirdiğinin özeti."
        tape="#FADFAE"
        items={[
          "Aylık sayfa: kaç film, kaç bölüm, ayın baskın duygusu",
          "Duygu dağılımı ve en uzun izleme serisi",
          "Yıl sonu özeti",
          "İleride: ayın özetini yazan yapay zekâ",
        ]}
      />
    </PageShell>
  );
}
