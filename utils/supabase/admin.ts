import { createClient } from "@supabase/supabase-js";

/**
 * Strictly server-side Supabase admin client using SUPABASE_SERVICE_ROLE_KEY.
 * NEVER import this file in Client Components.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey || serviceKey === "PASTE_YOUR_SECRET_KEY_HERE") {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is not configured in .env.local for server-side admin operations."
    );
  }

  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
