import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// Demo mode (sample data, saved only in the visitor's browser) is used when:
//  - the demo build sets VITE_DEMO=true, or
//  - you run `npm run dev` on your computer without database keys.
// A real (production) build NEVER falls back to demo mode, so real data can't end up in a browser by mistake.
export const isDemo = import.meta.env.VITE_DEMO === 'true' || (import.meta.env.DEV && (!url || !key));
export const isMisconfigured = !isDemo && (!url || !key);
export const supabase = isDemo || isMisconfigured ? null : createClient(url!, key!);

// True only in the published demo build (a sandboxed page: no file downloads, no print dialog).
export const isShowcase = import.meta.env.VITE_DEMO === 'true';
