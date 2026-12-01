import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** True when the Supabase settings are present in the environment. */
export function isConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/**
 * Server-only Supabase client using the service role key.
 * The tables have Row Level Security with no policies, so this server
 * client is the only way in; every query must filter by household.
 */
export function db(): SupabaseClient {
  if (!isConfigured()) {
    throw new Error("Supabase is not set up. Copy .env.example to .env.local and fill it in.");
  }
  client ??= createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
  return client;
}
