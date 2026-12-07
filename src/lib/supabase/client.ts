import { createBrowserClient } from "@supabase/ssr";

/**
 * Tarayıcıda çalışan bileşenler ("use client") için Supabase istemcisi.
 * Oturum bilgisini çerezlerden kendisi okur.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
