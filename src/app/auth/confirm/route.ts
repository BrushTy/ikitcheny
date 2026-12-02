import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";

/** Email confirmation link handler: verifies the token_hash with verifyOtp
 * (no PKCE verifier needed, so it works in any browser) and sets the session
 * cookies on the redirect response. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  // Only allow same-site paths: "/foo" is fine, but "//evil.com", "@evil.com"
  // or "https://..." would turn this into an open redirect.
  const rawNext = searchParams.get("next") ?? "/";
  const next =
    rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/\\") ? rawNext : "/";

  // The redirect response carries the session cookies set by the client
  // below — otherwise the browser would follow the redirect without a
  // session and bounce back to /login.
  const redirectUrl = NextResponse.redirect(`${origin}${next}`);

  if (tokenHash && type) {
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
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      return redirectUrl;
    }
  }

  // Verification failed: back to the login page with a specific reason.
  return NextResponse.redirect(`${origin}/login?error=1&reason=confirm`);
}
