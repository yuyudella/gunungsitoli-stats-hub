
-- ============ Spreadsheets cache ============
CREATE TABLE public.spreadsheets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  parents JSONB,
  created_time TIMESTAMPTZ,
  modified_time TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','valid','invalid','archived')),
  last_error TEXT,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.spreadsheets TO anon, authenticated;
GRANT ALL ON public.spreadsheets TO service_role;
ALTER TABLE public.spreadsheets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "spreadsheets readable by all" ON public.spreadsheets FOR SELECT USING (true);

-- ============ Kegiatan (1 row per spreadsheet) ============
CREATE TABLE public.kegiatan (
  spreadsheet_id TEXT PRIMARY KEY REFERENCES public.spreadsheets(id) ON DELETE CASCADE,
  nama TEXT,
  tahun INTEGER,
  tanggal_mulai DATE,
  deadline DATE,
  penanggung_jawab TEXT,
  status TEXT,
  target NUMERIC,
  last_update TIMESTAMPTZ,
  keterangan TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.kegiatan TO anon, authenticated;
GRANT ALL ON public.kegiatan TO service_role;
ALTER TABLE public.kegiatan ENABLE ROW LEVEL SECURITY;
CREATE POLICY "kegiatan readable by all" ON public.kegiatan FOR SELECT USING (true);
CREATE INDEX kegiatan_status_idx ON public.kegiatan(status);
CREATE INDEX kegiatan_tahun_idx ON public.kegiatan(tahun);

-- ============ Progress wilayah ============
CREATE TABLE public.progress_wilayah (
  id BIGSERIAL PRIMARY KEY,
  spreadsheet_id TEXT NOT NULL REFERENCES public.spreadsheets(id) ON DELETE CASCADE,
  nama_wilayah TEXT,
  target NUMERIC,
  realisasi NUMERIC,
  persentase NUMERIC,
  status TEXT,
  last_update TIMESTAMPTZ,
  keterangan TEXT
);
GRANT SELECT ON public.progress_wilayah TO anon, authenticated;
GRANT ALL ON public.progress_wilayah TO service_role;
ALTER TABLE public.progress_wilayah ENABLE ROW LEVEL SECURITY;
CREATE POLICY "progress_wilayah readable by all" ON public.progress_wilayah FOR SELECT USING (true);
CREATE INDEX progress_wilayah_sid_idx ON public.progress_wilayah(spreadsheet_id);

-- ============ Progress petugas ============
CREATE TABLE public.progress_petugas (
  id BIGSERIAL PRIMARY KEY,
  spreadsheet_id TEXT NOT NULL REFERENCES public.spreadsheets(id) ON DELETE CASCADE,
  nama_petugas TEXT,
  wilayah_tugas TEXT,
  target NUMERIC,
  realisasi NUMERIC,
  persentase NUMERIC,
  status TEXT,
  tanggal_update TIMESTAMPTZ,
  no_hp TEXT,
  keterangan TEXT
);
GRANT SELECT ON public.progress_petugas TO anon, authenticated;
GRANT ALL ON public.progress_petugas TO service_role;
ALTER TABLE public.progress_petugas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "progress_petugas readable by all" ON public.progress_petugas FOR SELECT USING (true);
CREATE INDEX progress_petugas_sid_idx ON public.progress_petugas(spreadsheet_id);

-- ============ Sync logs ============
CREATE TABLE public.sync_logs (
  id BIGSERIAL PRIMARY KEY,
  run_id UUID NOT NULL,
  spreadsheet_id TEXT,
  spreadsheet_name TEXT,
  status TEXT NOT NULL,
  durasi_ms INTEGER,
  waktu TIMESTAMPTZ NOT NULL DEFAULT now(),
  pesan_error TEXT,
  jumlah_sheet INTEGER,
  jumlah_data INTEGER
);
GRANT SELECT ON public.sync_logs TO anon, authenticated;
GRANT ALL ON public.sync_logs TO service_role;
ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sync_logs readable by all" ON public.sync_logs FOR SELECT USING (true);
CREATE INDEX sync_logs_run_idx ON public.sync_logs(run_id);
CREATE INDEX sync_logs_waktu_idx ON public.sync_logs(waktu DESC);

-- ============ Sync state (singleton) ============
CREATE TABLE public.sync_state (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  last_run_at TIMESTAMPTZ,
  last_run_status TEXT,
  last_run_id UUID,
  auto_interval_minutes INTEGER NOT NULL DEFAULT 10,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.sync_state TO anon, authenticated;
GRANT ALL ON public.sync_state TO service_role;
ALTER TABLE public.sync_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sync_state readable by all" ON public.sync_state FOR SELECT USING (true);
INSERT INTO public.sync_state (id) VALUES (1) ON CONFLICT DO NOTHING;
