import { imdbUrl, youtubeUrl } from "@/lib/videos";
import { Poster } from "./poster";

/**
 * The big poster on a title page. With a trailer, the poster itself opens it
 * on YouTube: a ▶ appears on hover (always in the corner on touch screens).
 * Underneath: "Fragman" and "IMDb'de aç", each only when there is one.
 */
export function TitlePoster({
  title,
  posterPath,
  trailerKey,
  imdbId,
}: {
  title: string;
  posterPath: string | null;
  trailerKey: string | null;
  imdbId: string | null;
}) {
  const poster = <Poster path={posterPath} title={title} width={200} className="h-auto w-[140px] sm:w-[200px]" />;

  return (
    <div className="mx-auto flex shrink-0 flex-col items-center gap-3 sm:mx-0">
      <div className="-rotate-[1.5deg]">
        {trailerKey ? (
          <a
            href={youtubeUrl(trailerKey)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${title} fragmanını YouTube'da izle`}
            className="group relative block overflow-hidden rounded-[4px]"
          >
            {poster}
            {/* Hover screens: a dark veil with a big ▶ */}
            <span
              aria-hidden
              className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-ink/35 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-paper/95 pl-1 text-xl text-ink">
                ▶
              </span>
              <span className="text-xs font-bold text-paper">fragmanı izle</span>
            </span>
            {/* Touch screens: a small ▶ in the corner, always visible */}
            <span
              aria-hidden
              className="absolute bottom-2 right-2 hidden h-8 w-8 items-center justify-center rounded-full bg-paper/95 pl-0.5 text-xs text-ink [@media(hover:none)]:flex"
            >
              ▶
            </span>
          </a>
        ) : (
          poster
        )}
      </div>

      {(trailerKey || imdbId) && (
        <div className="flex flex-wrap justify-center gap-2">
          {trailerKey && (
            <a
              href={youtubeUrl(trailerKey)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-sm font-bold text-paper hover:opacity-90"
            >
              <span aria-hidden>▶</span> Fragman
            </a>
          )}
          {imdbId && (
            <a
              href={imdbUrl(imdbId)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-9 items-center gap-1.5 rounded-full border border-line bg-card px-3.5 text-sm font-bold hover:border-ink-soft"
            >
              <span>
                <span className="rounded-[3px] bg-[#F5C518] px-1 text-[11px] font-black text-black">IMDb</span>
                &apos;de aç
              </span>
              <span aria-hidden>↗</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
}
