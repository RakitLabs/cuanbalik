import { createClient } from "@supabase/supabase-js";

// CuanBalik's original Supabase project remains the single source of truth.
// Publishable keys are browser-safe; RLS and auth.uid() enforce row access.
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)
  || "https://ryjfovewdzdhuugagspg.supabase.co";
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)
  || "sb_publishable_PCUtDySw_9ed3ig5GbhzHg_yYZ4zunI";

export const supabase = createClient(url, key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export const configReady = true;
