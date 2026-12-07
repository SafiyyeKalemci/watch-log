import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

/**
 * Supabase client for server code (Server Components, Server Actions,
 * Route Handlers). Created fresh for every request.
 */
export async function createClient() {
  const cookieStore = await cookies();

  // Supabase's session check reads Date.now() internally. With Cache
  // Components + Partial Prefetching (Next.js 16) we must mark everything
  // after this point as request-time before any clock read happens.
  await io();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Server Components cannot write cookies; that's expected.
            // src/proxy.ts refreshes the session on every request.
          }
        },
      },
    },
  );
}
