import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Pages only the signed-in owner can see */
const PROTECTED_PREFIX = "/admin";
const LOGIN_PATH = "/login";

/**
 * Runs on every request (via src/proxy.ts):
 * 1) Refreshes the auth session before it expires.
 * 2) Keeps visitors who are not signed in out of /admin.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // Headers that stop responses carrying a refreshed session from being cached
          Object.entries(headers ?? {}).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  // IMPORTANT: do not add code between createServerClient and this call,
  // otherwise users can be signed out at random.
  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims);
  const path = request.nextUrl.pathname;

  // Not signed in and trying to open /admin -> /login
  if (!isLoggedIn && path.startsWith(PROTECTED_PREFIX)) {
    return redirectKeepingCookies(request, response, LOGIN_PATH);
  }

  // Already signed in, no need for /login -> /admin
  if (isLoggedIn && path === LOGIN_PATH) {
    return redirectKeepingCookies(request, response, PROTECTED_PREFIX);
  }

  return response;
}

/** Redirect without losing the refreshed session cookies */
function redirectKeepingCookies(
  request: NextRequest,
  from: NextResponse,
  pathname: string,
) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  const redirect = NextResponse.redirect(url);
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}
