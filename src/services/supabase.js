import { createClient } from '@supabase/supabase-js';

// Public values (safe in the browser). Set them in the project-root .env file.
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Add them to .env in the project root and restart Vite.');
}

/** Used only for authentication; all data goes through the InterviewIQ API. */
export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
