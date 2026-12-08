import { ComingSoon } from "@/components/coming-soon";
import { PageShell } from "@/components/page-shell";

export default function HomePage() {
  return (
    <PageShell>
      <ComingSoon
        kicker="defter"
        title="Son 6 ay nasıl hissettirdi?"
        description="Ana sayfa, izlediğim her şeyin bıraktığı duyguları bir defter sayfası gibi gösterecek."
        items={[
          "Duygu haritası: her gün bir kare, rengi o günün duygusu",
          "Bu haftanın kayıtları, el yazısı notlarla",
          "Sinemada izlenenler bilet olarak",
          "Bu ayın sayfası ve şu sıralar izlenen dizi",
        ]}
      />
    </PageShell>
  );
}
