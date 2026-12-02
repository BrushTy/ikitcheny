import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

/** Middleware: visitors who are not signed in are sent to /login before they
 * can view house pages or the homepage. House links (/h/...) stay open —
 * housemates use those links directly without an account. */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Pages that don't need a session
  if (
    pathname === "/login" ||
    pathname.startsWith("/auth/") || // callback and confirm both work without a session
    pathname.startsWith("/h/") // house links remain the open path for housemates
  ) {
    return NextResponse.next();
  }

  const response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }: { name: string; value: string; options: CookieOptions }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && pathname !== "/login") {
    // Not signed in: send visitors to the login page (keep their destination
    // so we can redirect back after login if we want to later).
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    // Run on everything except static files, images and the auth routes
    // handled above.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
