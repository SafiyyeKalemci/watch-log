import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * A cookie-free Supabase client for public pages. It always reads as a
 * visitor (the anon role), so RLS only lets it see public data, and because
 * it doesn't touch cookies its results can be cached with "use cache".
 */
export function createPublicClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );
}
