import { logError } from "@/lib/log";

/**
 * GET /api/tmdb/logo/<file>.png: a TMDB title logo, served from our own origin.
 * The title page paints logos in ink with a CSS mask, and browsers only load
 * mask images cross-origin when the host allows it (TMDB's image host doesn't).
 * Only TMDB file names get through, so this can't be used to fetch anything else.
 */
const FILE = /^[A-Za-z0-9]{10,40}\.(png|svg)$/;

export async function GET(_request: Request, { params }: RouteContext<"/api/tmdb/logo/[file]">) {
  const { file } = await params;
  if (!FILE.test(file)) return new Response("Not found", { status: 404 });

  // Sized PNGs for PNG logos; SVGs only exist at their original size
  const size = file.endsWith(".svg") ? "original" : "w500";
  try {
    const res = await fetch(`https://image.tmdb.org/t/p/${size}/${file}`);
    if (!res.ok) return new Response("Not found", { status: 404 });
    return new Response(res.body, {
      headers: {
        "Content-Type": res.headers.get("Content-Type") ?? (file.endsWith(".svg") ? "image/svg+xml" : "image/png"),
        // TMDB never changes a file under the same name
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    logError("tmdb-logo", error);
    return new Response("Unavailable", { status: 502 });
  }
}
