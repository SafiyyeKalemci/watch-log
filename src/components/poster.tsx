import Image from "next/image";

/**
 * A TMDB poster at the right size. TMDB already serves resized images, so we
 * skip Next's optimizer (saves the free hosting quota). Missing posters get a
 * quiet paper-colored placeholder.
 */
export function Poster({
  path,
  title,
  width,
  className = "",
}: {
  path: string | null;
  title: string;
  width: number;
  className?: string;
}) {
  const height = Math.round(width * 1.5);
  const size = width <= 60 ? "w92" : width <= 120 ? "w185" : "w342";

  if (!path) {
    return (
      <div
        aria-hidden
        style={{ width, height }}
        className={`shrink-0 rounded-[4px] border border-line bg-desk ${className}`}
      />
    );
  }

  return (
    <Image
      src={`https://image.tmdb.org/t/p/${size}${path}`}
      alt={`${title} afişi`}
      width={width}
      height={height}
      unoptimized
      className={`shrink-0 rounded-[4px] border border-line object-cover ${className}`}
    />
  );
}
