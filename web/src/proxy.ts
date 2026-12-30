import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { config as settings } from "@/server/config";

/** Keeps staff signed in while they work. It is not the security check: every page and action does its own. */
export async function proxy(request: NextRequest) {
  const { supabase, siteUrl } = settings();
  let response = NextResponse.next({ request });
  if (!supabase) return response;
  const client = createServerClient(supabase.url, supabase.publishableKey, {
    cookieOptions: { httpOnly: true, secure: siteUrl?.startsWith("https:") ?? true, sameSite: "lax", path: "/" },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (all, headers) => {
        for (const { name, value } of all) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of all) response.cookies.set(name, value, options);
        for (const [k, v] of Object.entries(headers ?? {})) response.headers.set(k, v);
      },
    },
  });
  await client.auth.getClaims();
  return response;
}

export const config = { matcher: ["/staff/:path*", "/driver/:path*", "/partner/:path*"] };
