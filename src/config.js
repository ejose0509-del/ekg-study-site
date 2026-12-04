// Supabase project settings. The anon key is public by design: Row Level Security in
// supabase/schema.sql decides what each signed-in student can read and write.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://tshmcqwdxdoctbnhibkj.supabase.co';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_jGMwYN3OvABfxMWiV-djkQ_4iGC5UgU';
export const SITE_NAME = 'EKG Study';
