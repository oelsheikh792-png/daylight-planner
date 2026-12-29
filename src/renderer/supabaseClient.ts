import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://aszjyfpfwhdukvcjaqrr.supabase.co';
// Public publishable key — safe for browser/mobile clients; all table access is locked down by Postgres RLS.
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_dTqRw1Dp-eoVDXvPqImhfw_wSbC2cp9';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
  realtime: {
    params: { eventsPerSecond: 4 },
  },
});
