import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";
import { PageShell } from "@/components/page-shell";

export const metadata: Metadata = { title: "Yapım · watch-log" };

export default function TitlePage() {
  return (
    <PageShell>
      <ComingSoon
        kicker="yapım sayfası"
        title="Film ve dizi ayrıntıları"
        description="Her film ve dizinin kendi sayfası: TMDB bilgileri ve benim bu yapımla geçmişim."
        tape="#BFD7F0"
        items={[
          "Afiş, özet, türler ve oyuncular",
          "Dizilerde her bölüm bir kutu, rengi bıraktığı duygu",
          "Bu yapıma yazdığım notlar",
          "Bende bıraktığı duyguların dağılımı",
        ]}
      />
    </PageShell>
  );
}
