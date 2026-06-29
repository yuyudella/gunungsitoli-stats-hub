import { createServerFn } from "@tanstack/react-start";

export const runSync = createServerFn({ method: "POST" }).handler(async () => {
  const { requireAdmin } = await import("./admin.server");
  requireAdmin();
  const { runFullSync } = await import("./google/sync.server");
  return runFullSync();
});

export interface DiagnosticsData {
  folderId: string | null;
  serviceAccount: { ok: boolean; email: string | null; projectId: string | null; error?: string };
  accessToken: { ok: boolean; error?: string };
  driveApi: { ok: boolean; error?: string };
  sheetsApi: { ok: boolean; error?: string };
  counts: { total: number; valid: number; invalid: number; archived: number };
  lastRun: { at: string | null; status: string | null; runId: string | null };
  spreadsheets: Array<{
    id: string;
    name: string;
    status: string;
    last_synced_at: string | null;
    last_error: string | null;
    jumlah_data: number;
  }>;
}

export const getDiagnostics = createServerFn({ method: "GET" }).handler(async (): Promise<DiagnosticsData> => {
  const { requireAdmin } = await import("./admin.server");
  requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { probeAccessToken, readGoogleCreds } = await import("./google/jwt.server");
  const { probeDrive } = await import("./google/drive.server");
  const { probeSheets } = await import("./google/sheets.server");

  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID ?? null;

  let sa: DiagnosticsData["serviceAccount"];
  try {
    const c = readGoogleCreds();
    sa = { ok: true, email: c.clientEmail, projectId: c.projectId };
  } catch (e) {
    sa = { ok: false, email: null, projectId: null, error: (e as Error).message };
  }

  const [tokProbe, driveProbe, sheetsProbe] = await Promise.all([
    probeAccessToken(),
    folderId ? probeDrive(folderId) : Promise.resolve({ ok: false, error: "GOOGLE_DRIVE_FOLDER_ID kosong" }),
    probeSheets(),
  ]);

  const { data: rows } = await supabaseAdmin
    .from("spreadsheets")
    .select("id,name,status,last_synced_at,last_error")
    .order("name", { ascending: true });

  const list = rows ?? [];
  const counts = {
    total: list.length,
    valid: list.filter((r) => r.status === "valid").length,
    invalid: list.filter((r) => r.status === "invalid").length,
    archived: list.filter((r) => r.status === "archived").length,
  };

  // Counts per spreadsheet from latest log
  const dataCounts = new Map<string, number>();
  const { data: logs } = await supabaseAdmin
    .from("sync_logs")
    .select("spreadsheet_id,jumlah_data,waktu")
    .not("spreadsheet_id", "is", null)
    .order("waktu", { ascending: false })
    .limit(500);
  for (const l of logs ?? []) {
    if (l.spreadsheet_id && !dataCounts.has(l.spreadsheet_id)) {
      dataCounts.set(l.spreadsheet_id, l.jumlah_data ?? 0);
    }
  }

  const { data: state } = await supabaseAdmin
    .from("sync_state")
    .select("last_run_at,last_run_status,last_run_id")
    .eq("id", 1)
    .maybeSingle();

  return {
    folderId,
    serviceAccount: sa,
    accessToken: tokProbe,
    driveApi: driveProbe,
    sheetsApi: sheetsProbe,
    counts,
    lastRun: {
      at: state?.last_run_at ?? null,
      status: state?.last_run_status ?? null,
      runId: state?.last_run_id ?? null,
    },
    spreadsheets: list.map((r) => ({
      id: r.id,
      name: r.name,
      status: r.status,
      last_synced_at: r.last_synced_at,
      last_error: r.last_error,
      jumlah_data: dataCounts.get(r.id) ?? 0,
    })),
  };
});

const REQUIRED_TABS = ["INFORMASI_KEGIATAN", "PROGRESS_WILAYAH", "PROGRESS_PETUGAS"] as const;

export interface LiveSpreadsheetCheck {
  id: string;
  name: string;
  modifiedTime: string | null;
  ok: boolean;
  tabs: Record<string, boolean>;
  allTabs: string[];
  error: string | null;
}

export interface LiveDiagnosticsData {
  folderId: string | null;
  serviceAccount: { ok: boolean; email: string | null; projectId: string | null; error: string | null };
  accessToken: { ok: boolean; error: string | null };
  driveApi: { ok: boolean; error: string | null };
  sheetsApi: { ok: boolean; error: string | null };
  folder: { ok: boolean; error: string | null };
  totalSpreadsheets: number;
  spreadsheets: LiveSpreadsheetCheck[];
  checkedAt: string;
}

export const getLiveDiagnostics = createServerFn({ method: "GET" }).handler(async (): Promise<LiveDiagnosticsData> => {
  const { requireAdmin } = await import("./admin.server");
  requireAdmin();
  const { probeAccessToken, readGoogleCreds } = await import("./google/jwt.server");
  const { probeDrive, listSpreadsheetsInFolder } = await import("./google/drive.server");
  const { probeSheets, getSheetTitles } = await import("./google/sheets.server");

  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID ?? null;

  let sa: LiveDiagnosticsData["serviceAccount"];
  try {
    const c = readGoogleCreds();
    sa = { ok: true, email: c.clientEmail, projectId: c.projectId, error: null };
  } catch (e) {
    sa = { ok: false, email: null, projectId: null, error: (e as Error).message };
  }

  const [tokProbe, driveProbe, sheetsProbe] = await Promise.all([
    probeAccessToken(),
    folderId ? probeDrive(folderId) : Promise.resolve({ ok: false, error: "GOOGLE_DRIVE_FOLDER_ID kosong" }),
    probeSheets(),
  ]);

  let folder: { ok: boolean; error: string | null } = { ok: false, error: "GOOGLE_DRIVE_FOLDER_ID kosong" };
  let files: Array<{ id: string; name: string; modifiedTime?: string }> = [];
  if (folderId && tokProbe.ok) {
    try {
      files = await listSpreadsheetsInFolder(folderId);
      folder = { ok: true, error: null };
    } catch (e) {
      folder = { ok: false, error: (e as Error).message };
    }
  } else if (folderId) {
    folder = { ok: false, error: tokProbe.error ?? "Access token tidak tersedia" };
  }

  // Limit concurrent calls
  const CONCURRENCY = 6;
  const out: LiveSpreadsheetCheck[] = new Array(files.length);
  let idx = 0;
  async function worker() {
    while (true) {
      const i = idx++;
      if (i >= files.length) return;
      const f = files[i];
      try {
        const titles = await getSheetTitles(f.id);
        const set = new Set(titles);
        const tabs: Record<string, boolean> = {};
        for (const t of REQUIRED_TABS) tabs[t] = set.has(t);
        out[i] = {
          id: f.id,
          name: f.name,
          modifiedTime: f.modifiedTime ?? null,
          ok: REQUIRED_TABS.every((t) => tabs[t]),
          tabs,
          allTabs: titles,
          error: null,
        };
      } catch (e) {
        out[i] = {
          id: f.id,
          name: f.name,
          modifiedTime: f.modifiedTime ?? null,
          ok: false,
          tabs: Object.fromEntries(REQUIRED_TABS.map((t) => [t, false])),
          allTabs: [],
          error: (e as Error).message,
        };
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, files.length) }, () => worker()));

  return {
    folderId,
    serviceAccount: sa,
    accessToken: { ok: tokProbe.ok, error: tokProbe.error ?? null },
    driveApi: { ok: driveProbe.ok, error: driveProbe.error ?? null },
    sheetsApi: { ok: sheetsProbe.ok, error: sheetsProbe.error ?? null },
    folder,
    totalSpreadsheets: files.length,
    spreadsheets: out,
    checkedAt: new Date().toISOString(),
  };
});