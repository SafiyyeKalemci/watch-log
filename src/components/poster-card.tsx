import Image from "next/image";
import Link from "next/link";
import { getMood } from "@/lib/moods";

/**
 * A poster tile linking to the title page, with an optional mood strip along
 * the bottom edge. Used by the archive and the moods page.
 */
export function PosterCard({
  id,
  title,
  posterPath,
  mood,
  children,
}: {
  id: number;
  title: string;
  posterPath: string | null;
  mood?: string | null;
  /** Lines under the poster (title, year, stars...) */
  children?: React.ReactNode;
}) {
  const strip = getMood(mood);
  return (
    <Link href={`/titles/${id}`} className="group block">
      <div className="relative overflow-hidden rounded-md border border-line bg-desk transition-transform group-hover:-translate-y-0.5 group-hover:-rotate-1">
        {posterPath ? (
          <Image
            src={`https://image.tmdb.org/t/p/w342${posterPath}`}
            alt={`${title} afişi`}
            width={342}
            height={513}
            unoptimized
            className="aspect-[2/3] h-auto w-full object-cover"
          />
        ) : (
          <div aria-hidden className="aspect-[2/3] w-full" />
        )}
        {strip && (
          <span title={`en çok ${strip.label}`} className="absolute inset-x-0 bottom-0 h-2" style={{ background: strip.bg }} />
        )}
      </div>
      {children}
    </Link>
  );
}
