import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/session";

// In Next.js 16 the "middleware" file convention was renamed to "proxy".
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Every request except static files and images
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
