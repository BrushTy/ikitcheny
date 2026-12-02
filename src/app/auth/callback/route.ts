import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

/** OAuth callback: exchanges the Google code for a session (cookies set by
 * @supabase/ssr) and redirects to the requested page. The session cookies
 * are attached to the redirect response so the browser keeps them. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // Only allow same-site paths: "/foo" is fine, but "//evil.com", "@evil.com"
  // or "https://..." would turn this into an open redirect.
  const rawNext = searchParams.get("next") ?? "/";
  const next =
    rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/\\") ? rawNext : "/";
  // Sign-up emails pass from=signup so a failed exchange can still tell the
  // user their email was confirmed (PKCE links only work in the signup browser).
  const from = searchParams.get("from");

  // The redirect response carries the session cookies set by the client
  // below — otherwise the browser would follow the redirect without a
  // session and bounce back to /login.
  const redirectUrl = NextResponse.redirect(`${origin}${next}`);

  if (code) {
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
              redirectUrl.cookies.set(name, value, options),
            );
          },
        },
      },
    );
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return redirectUrl;
    }
    // PKCE sign-up links only exchange in the browser that signed up. If the
    // link was opened elsewhere, Supabase has already confirmed the email —
    // send them to sign in instead of a generic error.
    if (from === "signup") {
      return NextResponse.redirect(`${origin}/login?confirmed=1`);
    }
  }

  // Auth failed: back to the login page with an error flag.
  return NextResponse.redirect(`${origin}/login?error=1`);
}
