DROP POLICY IF EXISTS "progress_petugas readable by all" ON public.progress_petugas;
DROP POLICY IF EXISTS "spreadsheets readable by all" ON public.spreadsheets;
REVOKE SELECT ON public.progress_petugas FROM anon;
REVOKE SELECT ON public.spreadsheets FROM anon;
CREATE POLICY "progress_petugas readable by authenticated" ON public.progress_petugas FOR SELECT TO authenticated USING (true);
CREATE POLICY "spreadsheets readable by authenticated" ON public.spreadsheets FOR SELECT TO authenticated USING (true);