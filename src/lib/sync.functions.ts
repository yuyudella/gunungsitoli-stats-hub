import { createServerFn } from "@tanstack/react-start";

export const runSync = createServerFn({ method: "POST" }).handler(async () => {
  const { requireAdmin } = await import("./admin.server");
  await requireAdmin();
  const { runFullSync } = await import("./google/sync.server");
  return runFullSync();
});

/**
 * Hapus seluruh cache monitoring (spreadsheets, kegiatan, progress_wilayah,
 * progress_petugas) lalu jalankan sinkronisasi penuh dari Google Drive aktif.
 *
 * TIDAK menghapus: sync_logs, sync_state, app_config, config_history,
 * akun pengguna, atau konfigurasi sistem.
 *
 * Digunakan HANYA ketika Admin mengganti Google Drive Folder ID sehingga
 * sistem mengikuti single source of truth dari Drive yang baru.
 */
export const resetCacheAndSync = createServerFn({ method: "POST" }).handler(async () => {
  const { requireStrictAdmin } = await import("./admin.server");
  await requireStrictAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { runFullSync } = await import("./google/sync.server");

  // Urutan hapus mengikuti FK (child dulu, parent terakhir).
  // .neq("spreadsheet_id","") memastikan predicate WHERE tidak kosong
  // (supabase-js menolak DELETE tanpa filter untuk keamanan).
  await supabaseAdmin.from("progress_petugas").delete().neq("spreadsheet_id", "__none__");
  await supabaseAdmin.from("progress_wilayah").delete().neq("spreadsheet_id", "__none__");
  await supabaseAdmin.from("kegiatan").delete().neq("spreadsheet_id", "__none__");
  await supabaseAdmin.from("spreadsheets").delete().neq("id", "__none__");

  const summary = await runFullSync();
  return { ...summary, cacheReset: true as const };
});

export interface DiagnosticsData {
  authError?: string | null;
  folderId: string | null;
  serviceAccount: { ok: boolean; email: string | null; projectId: string | null; error?: string };
  accessToken: { ok: boolean; error?: string };
  driveApi: { ok: boolean; error?: string };
  sheetsApi: { ok: boolean; error?: string };
  counts: { total: number; valid: number; invalid: number; archived: number };
  drive: { ok: boolean; total: number; error: string | null };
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
  try {
    await requireAdmin();
  } catch (e) {
    return {
      authError: (e as Error).message,
      folderId: null,
      serviceAccount: { ok: false, email: null, projectId: null, error: (e as Error).message },
      accessToken: { ok: false, error: (e as Error).message },
      driveApi: { ok: false, error: (e as Error).message },
      sheetsApi: { ok: false, error: (e as Error).message },
      counts: { total: 0, valid: 0, invalid: 0, archived: 0 },
      drive: { ok: false, total: 0, error: (e as Error).message },
      lastRun: { at: null, status: null, runId: null },
      spreadsheets: [],
    };
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { probeAccessToken, readGoogleCreds } = await import("./google/jwt.server");
  const { probeDrive } = await import("./google/drive.server");
  const { listSpreadsheetsInFolder } = await import("./google/drive.server");
  const { probeSheets } = await import("./google/sheets.server");
  const { getActiveFolderId } = await import("./google/folder.server");

  const folderId = await getActiveFolderId();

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
    .select("id,name,status,last_synced_at,last_error,parents")
    .order("name", { ascending: true });

  // Live: hitung file spreadsheet aktual dari folder Google Drive
  let drive: { ok: boolean; total: number; error: string | null } = {
    ok: false,
    total: 0,
    error: folderId ? null : "GOOGLE_DRIVE_FOLDER_ID kosong",
  };
  let liveIds: Set<string> | null = null;
  if (folderId && tokProbe.ok && driveProbe.ok) {
    try {
      const files = await listSpreadsheetsInFolder(folderId);
      drive = { ok: true, total: files.length, error: null };
      liveIds = new Set(files.map((f) => f.id));
    } catch (e) {
      drive = { ok: false, total: 0, error: (e as Error).message };
    }
  } else if (folderId) {
    drive = { ok: false, total: 0, error: tokProbe.error ?? driveProbe.error ?? "Drive tidak dapat diakses" };
  }

  // Hanya tampilkan spreadsheet milik Google Drive yang sedang aktif.
  // File yang sudah dihapus dari folder aktif tetap tampil (status archived).
  const belongsToActiveFolder = (r: { id: string; parents: unknown }) => {
    if (!folderId) return true;
    const parents = Array.isArray(r.parents) ? (r.parents as unknown[]).map(String) : null;
    if (parents && parents.length > 0) return parents.includes(folderId);
    return liveIds ? liveIds.has(r.id) : false;
  };

  const list = (rows ?? []).filter(belongsToActiveFolder);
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
    drive,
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

export interface ConnectionStep {
  key: string;
  label: string;
  ok: boolean;
  detail: string | null;
  error: string | null;
  durationMs: number;
}

export interface ConnectionTestResult {
  checkedAt: string;
  steps: ConnectionStep[];
  stoppedAt: string | null;
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("Request timeout saat menghubungi Google API.")), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

export const testGoogleConnection = createServerFn({ method: "POST" }).handler(
  async (): Promise<ConnectionTestResult> => {
    const { requireAdmin } = await import("./admin.server");
    await requireAdmin();
    const { getAccessToken } = await import("./google/jwt.server");
    const { getSheetTitles } = await import("./google/sheets.server");

    const steps: ConnectionStep[] = [];
    let stoppedAt: string | null = null;

    async function run(key: string, label: string, fn: () => Promise<string>) {
      if (stoppedAt) return;
      const t0 = Date.now();
      try {
        const detail = await withTimeout(fn(), 15000);
        steps.push({ key, label, ok: true, detail, error: null, durationMs: Date.now() - t0 });
      } catch (e) {
        const msg = (e as Error).message || String(e);
        steps.push({ key, label, ok: false, detail: null, error: msg, durationMs: Date.now() - t0 });
        stoppedAt = key;
      }
    }

    const { getActiveFolderId } = await import("./google/folder.server");
    const projectId = process.env.GOOGLE_PROJECT_ID ?? "";
    const clientEmail = process.env.GOOGLE_CLIENT_EMAIL ?? "";
    const privateKey = process.env.GOOGLE_PRIVATE_KEY ?? "";
    const folderId = (await getActiveFolderId()) ?? "";

    await run("env.project", "Membaca GOOGLE_PROJECT_ID", async () => {
      if (!projectId) throw new Error("GOOGLE_PROJECT_ID kosong / belum diset.");
      return projectId;
    });
    await run("env.email", "Membaca GOOGLE_CLIENT_EMAIL", async () => {
      if (!clientEmail) throw new Error("GOOGLE_CLIENT_EMAIL kosong / belum diset.");
      return clientEmail;
    });
    await run("env.key", "Membaca GOOGLE_PRIVATE_KEY", async () => {
      if (!privateKey) throw new Error("GOOGLE_PRIVATE_KEY kosong / belum diset.");
      const looksPem = privateKey.includes("BEGIN PRIVATE KEY") || privateKey.includes("BEGIN RSA PRIVATE KEY");
      if (!looksPem) throw new Error("Invalid private key: format PEM tidak terdeteksi (BEGIN PRIVATE KEY).");
      return `Panjang ${privateKey.length} karakter, format PEM terdeteksi.`;
    });

    let token = "";
    await run("jwt+token", "Membuat JWT & meminta Access Token Google", async () => {
      try {
        token = await getAccessToken();
      } catch (e) {
        const msg = (e as Error).message;
        if (/invalid_grant/i.test(msg)) throw new Error(`invalid_grant — ${msg}`);
        if (/signature/i.test(msg)) throw new Error(`JWT Signature Error — ${msg}`);
        if (/private key|pkcs8|decode/i.test(msg)) throw new Error(`Invalid private key — ${msg}`);
        throw e;
      }
      return `Access token diperoleh (${token.length} karakter).`;
    });

    await run("drive.api", "Mengakses Google Drive API", async () => {
      const res = await fetch(
        "https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)",
        { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) },
      );
      const text = await res.text();
      if (!res.ok) {
        if (res.status === 403 && /SERVICE_DISABLED|accessNotConfigured|has not been used/i.test(text)) {
          throw new Error(`Drive API not enabled. ${text}`);
        }
        if (/PERMISSION_DENIED/i.test(text)) throw new Error(`PERMISSION_DENIED — ${text}`);
        throw new Error(`Drive API gagal (${res.status}): ${text}`);
      }
      return "Drive API merespon OK.";
    });

    let firstFileId = "";
    let firstFileName = "";
    await run("folder", "Membuka folder GOOGLE_DRIVE_FOLDER_ID", async () => {
      if (!folderId) throw new Error("GOOGLE_DRIVE_FOLDER_ID kosong / belum diset.");
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files/${folderId}?fields=id,name,mimeType&supportsAllDrives=true`,
        { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) },
      );
      const text = await res.text();
      if (res.status === 404) throw new Error(`Folder not found: ${folderId}`);
      if (!res.ok) throw new Error(`Folder error (${res.status}): ${text}`);
      const j = JSON.parse(text) as { name?: string; mimeType?: string };
      if (j.mimeType && j.mimeType !== "application/vnd.google-apps.folder") {
        throw new Error(`ID bukan folder (mimeType: ${j.mimeType}).`);
      }
      return `Folder ditemukan: ${j.name ?? folderId}`;
    });

    await run("folder.count", "Menghitung jumlah spreadsheet di folder", async () => {
      const q = `'${folderId}' in parents and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`;
      const params = new URLSearchParams({
        q, fields: "files(id,name)", pageSize: "100",
        supportsAllDrives: "true", includeItemsFromAllDrives: "true",
      });
      const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`, {
        headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000),
      });
      const text = await res.text();
      if (!res.ok) throw new Error(`Drive list gagal (${res.status}): ${text}`);
      const j = JSON.parse(text) as { files?: Array<{ id: string; name: string }> };
      const files = j.files ?? [];
      if (files.length > 0) {
        firstFileId = files[0].id;
        firstFileName = files[0].name;
      }
      return `${files.length} spreadsheet ditemukan.`;
    });

    let titles: string[] = [];
    await run("sheet.open", "Membaca spreadsheet pertama (Sheets API)", async () => {
      if (!firstFileId) throw new Error("Tidak ada spreadsheet untuk dibaca.");
      try {
        titles = await getSheetTitles(firstFileId);
      } catch (e) {
        const msg = (e as Error).message;
        if (/SERVICE_DISABLED|accessNotConfigured|has not been used/i.test(msg)) {
          throw new Error(`Sheets API not enabled. ${msg}`);
        }
        if (/PERMISSION_DENIED/i.test(msg)) throw new Error(`PERMISSION_DENIED — ${msg}`);
        if (/404|not found/i.test(msg)) throw new Error(`File not found: ${firstFileId}`);
        throw e;
      }
      return `"${firstFileName}" — ${titles.length} tab.`;
    });

    for (const tab of REQUIRED_TABS) {
      await run(`tab.${tab}`, `Mengecek tab ${tab}`, async () => {
        if (!titles.includes(tab)) {
          throw new Error(`Tab "${tab}" tidak ditemukan. Tabs tersedia: ${titles.join(", ") || "—"}`);
        }
        return "Tab ditemukan.";
      });
    }

    return { checkedAt: new Date().toISOString(), steps, stoppedAt };
  },
);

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
  await requireAdmin();
  const { probeAccessToken, readGoogleCreds } = await import("./google/jwt.server");
  const { probeDrive, listSpreadsheetsInFolder } = await import("./google/drive.server");
  const { probeSheets, getSheetTitles } = await import("./google/sheets.server");
  const { getActiveFolderId } = await import("./google/folder.server");

  const folderId = await getActiveFolderId();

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