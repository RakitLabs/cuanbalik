import { createClient } from "@supabase/supabase-js";

// CuanBalik member identity and wallet data live in FixKembalian Production.
// Keep the legacy CuanBalik project URL/key out of this client.
const url = import.meta.env.VITE_FIXKEMBALIAN_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_FIXKEMBALIAN_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const supabase = url && key ? createClient(url, key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
}) : null;

export const configReady = Boolean(supabase);
