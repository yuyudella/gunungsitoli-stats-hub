
-- Drop overly-permissive SELECT policies
DROP POLICY IF EXISTS "kegiatan readable by all" ON public.kegiatan;
DROP POLICY IF EXISTS "progress_wilayah readable by all" ON public.progress_wilayah;
DROP POLICY IF EXISTS "progress_petugas readable by authenticated" ON public.progress_petugas;
DROP POLICY IF EXISTS "sync_logs readable by all" ON public.sync_logs;
DROP POLICY IF EXISTS "sync_state readable by all" ON public.sync_state;
DROP POLICY IF EXISTS "app_config readable by authenticated" ON public.app_config;
DROP POLICY IF EXISTS "config_history readable by authenticated" ON public.config_history;

-- Revoke direct Data API access from anon/authenticated for these tables.
-- All app reads go through server functions using the service role, which bypasses RLS.
REVOKE ALL ON public.kegiatan FROM anon, authenticated;
REVOKE ALL ON public.progress_wilayah FROM anon, authenticated;
REVOKE ALL ON public.progress_petugas FROM anon, authenticated;
REVOKE ALL ON public.sync_logs FROM anon, authenticated;
REVOKE ALL ON public.sync_state FROM anon, authenticated;
REVOKE ALL ON public.app_config FROM anon, authenticated;
REVOKE ALL ON public.config_history FROM anon, authenticated;

-- Ensure service_role retains full access (bypasses RLS but keep grants explicit).
GRANT ALL ON public.kegiatan TO service_role;
GRANT ALL ON public.progress_wilayah TO service_role;
GRANT ALL ON public.progress_petugas TO service_role;
GRANT ALL ON public.sync_logs TO service_role;
GRANT ALL ON public.sync_state TO service_role;
GRANT ALL ON public.app_config TO service_role;
GRANT ALL ON public.config_history TO service_role;

-- Keep RLS enabled so any accidental anon/authenticated access is denied by default.
ALTER TABLE public.kegiatan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress_wilayah ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress_petugas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.config_history ENABLE ROW LEVEL SECURITY;
