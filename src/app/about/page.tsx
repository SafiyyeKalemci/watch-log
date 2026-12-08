import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";
import { PageShell } from "@/components/page-shell";

export const metadata: Metadata = { title: "Hakkında · watch-log" };

export default function AboutPage() {
  return (
    <PageShell>
      <ComingSoon
        kicker="hakkında"
        title="Bu defter neden var?"
        description="İzlediklerimi bir deftere yazacaktım; sonra kendi defterimi yapmaya karar verdim."
        tape="#D6C8EE"
        items={[
          "Projenin hikâyesi",
          "Yedi duygu ve ne anlama geldikleri",
          "Nasıl yapıldı: kullanılan teknolojiler",
        ]}
      />
    </PageShell>
  );
}
