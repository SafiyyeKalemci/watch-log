import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Her istekte çalışır (src/proxy.ts üzerinden) ve süresi dolmak üzere olan
 * giriş oturumunu yeniler. Server Component'ler çerez yazamadığı için
 * bu işi burada yapıyoruz.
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
          // Oturum yenilenen yanıtların önbelleğe alınmaması için gelen başlıklar
          Object.entries(headers ?? {}).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  // ÖNEMLİ: createServerClient ile bu satır arasına kod ekleme.
  // Aksi halde kullanıcı rastgele oturumdan düşebilir.
  await supabase.auth.getClaims();

  // Not: Site herkese açık olduğu için burada yönlendirme yok.
  // İleride kayıt ekleme sayfalarını (/yonetim) burada koruyacağız.
  return response;
}
