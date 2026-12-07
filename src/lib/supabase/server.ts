import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * Sunucuda çalışan kod (Server Component, Server Action, Route Handler)
 * için Supabase istemcisi. Her istekte yeniden oluşturulur.
 */
export async function createClient() {
  const cookieStore = await cookies();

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
            // Server Component içinden çerez yazılamaz, bu normal.
            // Oturumu src/proxy.ts her istekte yeniliyor.
          }
        },
      },
    },
  );
}
