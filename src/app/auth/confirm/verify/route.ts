import { NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";

/** POST handler for the confirm-email button: verifies the token_hash with
 * verifyOtp and sets the session cookies on the 303 redirect response. */
export async function POST(request: Request) {
  const { origin } = new URL(request.url);

  // Same-site check: this stops other websites from submitting the form and
  // signing a visitor into someone else's account. Cross-site POSTs to this
  // endpoint are rejected before any verification happens.
  const requestOrigin = request.headers.get("origin");
  if (requestOrigin && requestOrigin !== origin) {
    return NextResponse.redirect(`${origin}/login?error=1&reason=confirm`, 303);
  }
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite !== "same-origin") {
    return NextResponse.redirect(`${origin}/login?error=1&reason=confirm`, 303);
  }

  const formData = await request.formData();
  const tokenHash = String(formData.get("token_hash") ?? "");
  const type = formData.get("type") as EmailOtpType | null;
  // Only allow same-site paths: "/foo" is fine, but "//evil.com", "@evil.com"
  // or "https://..." would turn this into an open redirect.
  const rawNext = String(formData.get("next") ?? "/");
  const next =
    rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/\\") ? rawNext : "/";

  // The redirect response carries the session cookies set by the client
  // below — otherwise the browser would follow the redirect without a
  // session and bounce back to /login.
  const response = NextResponse.redirect(`${origin}${next}`, 303);

  if (tokenHash && type) {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            const cookie = request.headers.get("cookie");
            if (!cookie) return [];
            return cookie.split("; ").map((c) => {
              const [name, ...rest] = c.split("=");
              return { name: name.trim(), value: rest.join("=") };
            });
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }: { name: string; value: string; options: CookieOptions }) =>
              response.cookies.set(name, value, options),
            );
          },
        },
      },
    );
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      return response;
    }
  }

  // Verification failed: back to the login page with a specific reason.
  return NextResponse.redirect(`${origin}/login?error=1&reason=confirm`, 303);
}
