
CREATE TABLE public.app_config (
  key text PRIMARY KEY,
  value text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text
);
GRANT SELECT ON public.app_config TO authenticated;
GRANT ALL ON public.app_config TO service_role;
ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "app_config readable by authenticated" ON public.app_config FOR SELECT TO authenticated USING (true);

CREATE TABLE public.config_history (
  id bigserial PRIMARY KEY,
  key text NOT NULL,
  old_value text,
  new_value text,
  changed_by text,
  changed_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.config_history TO authenticated;
GRANT ALL ON public.config_history TO service_role;
ALTER TABLE public.config_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "config_history readable by authenticated" ON public.config_history FOR SELECT TO authenticated USING (true);
CREATE INDEX config_history_key_changed_at_idx ON public.config_history (key, changed_at DESC);
