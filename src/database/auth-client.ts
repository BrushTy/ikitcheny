import { createBrowserClient } from "@supabase/ssr";

/** Browser-side Supabase client (anon key) for auth — reading the session in
 * the browser and running OAuth sign-in. Data mutations stay on the server
 * via server actions using the service role key. */
export function createAuthClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
