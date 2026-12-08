/**
 * Error logging that actually says what went wrong. Supabase errors don't
 * print well on their own (Next.js shows them as `{}`), so we spell out the
 * code, message, details and hint. These lines only ever reach the server
 * logs and the dev overlay; visitors see a friendly message instead.
 */

type ErrorLike = { code?: unknown; message?: unknown; details?: unknown; hint?: unknown };

export function describeError(error: unknown): string {
  if (error && typeof error === "object") {
    const e = error as ErrorLike;
    const head = [e.code, e.message].filter((x) => typeof x === "string" && x !== "").join(": ");
    const extra = [e.details, e.hint].filter((x) => typeof x === "string" && x !== "").join(" · ");
    if (head) return extra ? `${head} (${extra})` : head;
    try {
      const json = JSON.stringify(error);
      if (json && json !== "{}") return json;
    } catch {
      // fall through
    }
  }
  return String(error);
}

/** console.error with a scope tag: `[watchlist] 23505: duplicate key value ...` */
export function logError(scope: string, error: unknown): void {
  console.error(`[${scope}] ${describeError(error)}`);
}
