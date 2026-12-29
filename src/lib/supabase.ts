import { createClient } from "@supabase/supabase-js";

// Public client credentials for the shared FixKembalian member backend.
// Publishable keys are intended for browser use; authorization remains enforced by RLS.
const url = (import.meta.env.VITE_FIXKEMBALIAN_SUPABASE_URL as string | undefined)
  || "https://fecxlbvomnwksypfgama.supabase.co";
const key = (import.meta.env.VITE_FIXKEMBALIAN_SUPABASE_PUBLISHABLE_KEY as string | undefined)
  || "sb_publishable_Map5eXcO5aL2eF9HUMjktw_aev6150q";

export const supabase = createClient(url, key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

export const configReady = true;
