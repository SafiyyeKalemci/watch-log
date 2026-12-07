import { createBrowserClient } from "@supabase/ssr";

/**
 * Supabase client for browser code ("use client" components).
 * Reads the session from cookies on its own.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
